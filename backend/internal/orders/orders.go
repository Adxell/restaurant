package orders

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"restaurant/internal/pricing"
	"restaurant/internal/promotions"
)

const (
	maxLines    = 50
	maxQuantity = 99
	pageSize    = 50
	maxKey      = 64
)

const (
	pending   = "pending"
	accepted  = "accepted"
	preparing = "preparing"
	completed = "completed"
	rejected  = "rejected"
	cancelled = "cancelled"
)

var statuses = []string{pending, accepted, preparing, completed, rejected, cancelled}

var (
	errNotFound     = errors.New("order not found")
	errTotalChanged = errors.New("order total changed")
)

type unavailableError struct{ names []string }

func (e *unavailableError) Error() string { return "unavailable: " + strings.Join(e.names, ", ") }

type statusError struct{ status string }

func (e *statusError) Error() string { return "order is " + e.status }

type lineInput struct {
	MenuItemID int64 `json:"menu_item_id"`
	ComboID    int64 `json:"combo_id"`
	Quantity   int64 `json:"quantity"`
}

func validateLines(lines []lineInput) string {
	if len(lines) == 0 {
		return "Your order is empty."
	}
	if len(lines) > maxLines {
		return fmt.Sprintf("An order can have at most %d different items.", maxLines)
	}
	seen := map[lineInput]bool{}
	for _, l := range lines {
		if (l.MenuItemID == 0) == (l.ComboID == 0) {
			return "Each line must be either an item or a combo."
		}
		if l.Quantity < 1 || l.Quantity > maxQuantity {
			return fmt.Sprintf("Quantities must be between 1 and %d.", maxQuantity)
		}
		l.Quantity = 0
		if seen[l] {
			return "Each item can only appear once."
		}
		seen[l] = true
	}
	return ""
}

type Line struct {
	Name              string      `json:"name"`
	UnitPriceCents    int64       `json:"unit_price_cents"`
	UnitDiscountCents int64       `json:"unit_discount_cents"`
	PromotionName     string      `json:"promotion_name"`
	Quantity          int64       `json:"quantity"`
	Components        []Component `json:"components"`
}

type Component struct {
	Name     string `json:"name"`
	Quantity int64  `json:"quantity"`
}

type quoteLine struct {
	MenuItemID int64 `json:"menu_item_id,omitempty"`
	ComboID    int64 `json:"combo_id,omitempty"`
	Line
	IsAvailable bool `json:"is_available"`
}

type quote struct {
	Lines []quoteLine `json:"lines"`
	pricing.Totals
}

func (q quote) unavailable() []string {
	var names []string
	for _, l := range q.Lines {
		if !l.IsAvailable {
			names = append(names, l.Name)
		}
	}
	return names
}

type querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

type product struct {
	Line
	available bool
}

// price looks up the current names, prices and promotions. lock ("FOR SHARE"
// or "") keeps items and combos from changing until the transaction ends.
func price(ctx context.Context, db querier, lines []lineInput, lock string) (quote, error) {
	var itemIDs, comboIDs []int64
	for _, l := range lines {
		if l.ComboID != 0 {
			comboIDs = append(comboIDs, l.ComboID)
		} else {
			itemIDs = append(itemIDs, l.MenuItemID)
		}
	}

	combos := map[int64]product{}
	contents := map[int64][]lineInput{}
	if len(comboIDs) > 0 {
		rows, err := db.Query(ctx, `SELECT id, name, price_cents, archived_at IS NULL
			FROM combos WHERE id = ANY($1) ORDER BY id `+lock, comboIDs)
		if err != nil {
			return quote{}, err
		}
		if combos, err = collectProducts(rows); err != nil {
			return quote{}, err
		}
		// Saving a combo updates its row, so the lock also covers its contents.
		rows, err = db.Query(ctx, `SELECT combo_id, menu_item_id, quantity FROM combo_items
			WHERE combo_id = ANY($1) ORDER BY menu_item_id`, comboIDs)
		if err != nil {
			return quote{}, err
		}
		var l lineInput
		_, err = pgx.ForEachRow(rows, []any{&l.ComboID, &l.MenuItemID, &l.Quantity}, func() error {
			contents[l.ComboID] = append(contents[l.ComboID], l)
			itemIDs = append(itemIDs, l.MenuItemID)
			return nil
		})
		if err != nil {
			return quote{}, err
		}
	}

	rows, err := db.Query(ctx, `SELECT id, name, price_cents, is_available AND archived_at IS NULL
		FROM menu_items WHERE id = ANY($1) ORDER BY id `+lock, itemIDs)
	if err != nil {
		return quote{}, err
	}
	items, err := collectProducts(rows)
	if err != nil {
		return quote{}, err
	}
	active, err := promotions.Active(ctx, db, time.Now())
	if err != nil {
		return quote{}, err
	}

	q := quote{Lines: make([]quoteLine, len(lines))}
	var priced []pricing.Line
	for i, in := range lines {
		p, ok := items[in.MenuItemID]
		if in.ComboID != 0 {
			p, ok = combos[in.ComboID]
		}
		if !ok {
			p.Name = "Unknown item"
		}
		p.Quantity, p.Components = in.Quantity, []Component{}
		// Promotions are for items only: combos already have their own price.
		if in.ComboID == 0 {
			best, discount := pricing.Best(p.UnitPriceCents, active[in.MenuItemID])
			p.PromotionName, p.UnitDiscountCents = best.Name, discount
		}
		for _, c := range contents[in.ComboID] {
			item := items[c.MenuItemID]
			p.available = p.available && item.available
			p.Components = append(p.Components, Component{item.Name, c.Quantity})
		}
		q.Lines[i] = quoteLine{in.MenuItemID, in.ComboID, p.Line, p.available}
		if p.available {
			priced = append(priced, pricing.Line{UnitPriceCents: p.UnitPriceCents,
				UnitDiscountCents: p.UnitDiscountCents, Quantity: p.Quantity})
		}
	}
	q.Totals = pricing.Sum(priced)
	return q, nil
}

func collectProducts(rows pgx.Rows) (map[int64]product, error) {
	found := map[int64]product{}
	var id int64
	var p product
	_, err := pgx.ForEachRow(rows, []any{&id, &p.Name, &p.UnitPriceCents, &p.available}, func() error {
		found[id] = p
		return nil
	})
	return found, err
}

type Order struct {
	ID              int64  `json:"id"`
	CustomerName    string `json:"customer_name"`
	Status          string `json:"status"`
	RejectionReason string `json:"rejection_reason"`
	pricing.Totals
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
	Lines     []Line    `json:"lines"`
}

type Service struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Service { return &Service{db} }

// place saves an order at the current prices. expectedTotal is what the
// customer saw, and is only used to notice a change. If the customer already
// placed an order with this key, it returns that order. An empty key never matches.
func (s *Service) place(ctx context.Context, userID int64, lines []lineInput, expectedTotal int64, key string) (Order, error) {
	var id int64
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		findPlaced := func() error {
			return tx.QueryRow(ctx, `SELECT id FROM orders WHERE user_id = $1 AND request_key = $2`, userID, key).Scan(&id)
		}
		if err := findPlaced(); !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		q, err := price(ctx, tx, lines, "FOR SHARE")
		if err != nil {
			return err
		}
		if names := q.unavailable(); len(names) > 0 {
			return &unavailableError{names}
		}
		if q.TotalCents != expectedTotal {
			return errTotalChanged
		}
		err = tx.QueryRow(ctx, `INSERT INTO orders (user_id, subtotal_cents, discount_cents, total_cents, request_key)
			VALUES ($1, $2, $3, $4, NULLIF($5, '')) ON CONFLICT (user_id, request_key) DO NOTHING RETURNING id`,
			userID, q.SubtotalCents, q.DiscountCents, q.TotalCents, key).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			// The same request arrived twice at once, and the other one won.
			return findPlaced()
		}
		if err != nil {
			return err
		}
		var components [][]any
		for _, l := range q.Lines {
			var lineID int64
			err := tx.QueryRow(ctx, `INSERT INTO order_lines (order_id, menu_item_id, combo_id, name,
					unit_price_cents, unit_discount_cents, promotion_name, quantity)
				VALUES ($1, NULLIF($2, 0), NULLIF($3, 0), $4, $5, $6, NULLIF($7, ''), $8) RETURNING id`,
				id, l.MenuItemID, l.ComboID, l.Name, l.UnitPriceCents, l.UnitDiscountCents, l.PromotionName, l.Quantity).Scan(&lineID)
			if err != nil {
				return err
			}
			for _, c := range l.Components {
				components = append(components, []any{lineID, c.Name, c.Quantity})
			}
		}
		_, err = tx.CopyFrom(ctx, pgx.Identifier{"order_line_components"},
			[]string{"order_line_id", "name", "quantity"}, pgx.CopyFromRows(components))
		return err
	})
	if err != nil {
		return Order{}, err
	}
	return s.get(ctx, id, userID)
}

type filter struct {
	id, userID, cursor int64
	statuses           []string
	oldestFirst        bool
}

// find returns one page. cursor is the last order of the previous page.
func (s *Service) find(ctx context.Context, f filter) ([]Order, bool, error) {
	after, order := "<", "DESC"
	if f.oldestFirst {
		after, order = ">", "ASC"
	}
	rows, err := s.db.Query(ctx, `SELECT o.id, u.first_name || ' ' || u.last_name, o.status,
			COALESCE(o.rejection_reason, ''), o.subtotal_cents, o.discount_cents, o.total_cents, o.created_at, o.updated_at
		FROM orders o JOIN users u ON u.id = o.user_id
		WHERE ($1 = 0 OR o.id = $1) AND ($2 = 0 OR o.user_id = $2) AND ($3 = 0 OR o.id `+after+` $3)
			AND (cardinality($4::text[]) = 0 OR o.status = ANY($4))
		ORDER BY o.id `+order+` LIMIT $5`,
		f.id, f.userID, f.cursor, append([]string{}, f.statuses...), pageSize+1)
	if err != nil {
		return nil, false, err
	}
	found, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Order, error) {
		o := Order{Lines: []Line{}}
		err := row.Scan(&o.ID, &o.CustomerName, &o.Status, &o.RejectionReason,
			&o.SubtotalCents, &o.DiscountCents, &o.TotalCents, &o.CreatedAt, &o.UpdatedAt)
		return o, err
	})
	if err != nil {
		return nil, false, err
	}
	more := len(found) > pageSize
	if more {
		found = found[:pageSize]
	}

	ids := make([]int64, len(found))
	index := map[int64]int{}
	for i, o := range found {
		ids[i], index[o.ID] = o.ID, i
	}
	// One row per component, or a single row for a line without any.
	rows, err = s.db.Query(ctx, `SELECT l.order_id, l.id, l.name, l.unit_price_cents, l.unit_discount_cents,
			COALESCE(l.promotion_name, ''), l.quantity, COALESCE(c.name, ''), COALESCE(c.quantity, 0)
		FROM order_lines l LEFT JOIN order_line_components c ON c.order_line_id = l.id
		WHERE l.order_id = ANY($1) ORDER BY l.id, c.id`, ids)
	if err != nil {
		return nil, false, err
	}
	var orderID, lineID, previous int64
	var l Line
	var c Component
	_, err = pgx.ForEachRow(rows, []any{&orderID, &lineID, &l.Name, &l.UnitPriceCents, &l.UnitDiscountCents,
		&l.PromotionName, &l.Quantity, &c.Name, &c.Quantity}, func() error {
		o := &found[index[orderID]]
		if lineID != previous {
			previous, l.Components = lineID, []Component{}
			o.Lines = append(o.Lines, l)
		}
		if c.Quantity > 0 {
			last := &o.Lines[len(o.Lines)-1]
			last.Components = append(last.Components, c)
		}
		return nil
	})
	return found, more, err
}

// get returns one order. With a userID, it only finds that customer's orders.
func (s *Service) get(ctx context.Context, id, userID int64) (Order, error) {
	if id <= 0 {
		return Order{}, errNotFound
	}
	found, _, err := s.find(ctx, filter{id: id, userID: userID})
	if err != nil {
		return Order{}, err
	}
	if len(found) == 0 {
		return Order{}, errNotFound
	}
	return found[0], nil
}

type change struct {
	from []string
	to   string
}

var (
	cancel   = change{[]string{pending, accepted}, cancelled}
	accept   = change{[]string{pending}, accepted}
	reject   = change{[]string{pending}, rejected}
	prepare  = change{[]string{accepted}, preparing}
	complete = change{[]string{preparing}, completed}
)

// apply changes the status in a single conditional update, so when two people
// change the same order at once, only one succeeds. userID works as in get;
// reason is only for rejections.
func (s *Service) apply(ctx context.Context, c change, id, userID int64, reason string) (Order, error) {
	// A finished order gives up its key, so the same cart can be ordered again.
	tag, err := s.db.Exec(ctx, `UPDATE orders SET status = $1, rejection_reason = NULLIF($2, ''), updated_at = now(),
			request_key = CASE WHEN $1 IN ('completed', 'rejected', 'cancelled') THEN NULL ELSE request_key END
		WHERE id = $3 AND ($4 = 0 OR user_id = $4) AND status = ANY($5)`, c.to, reason, id, userID, c.from)
	if err != nil {
		return Order{}, err
	}
	o, err := s.get(ctx, id, userID)
	if err != nil {
		return Order{}, err
	}
	if tag.RowsAffected() == 0 {
		return Order{}, &statusError{o.Status}
	}
	return o, nil
}
