package promotions

import (
	"context"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"restaurant/internal/pricing"
	"restaurant/internal/validate"
)

// localTime is how admins send and see times: in the restaurant's time zone,
// as in an HTML datetime-local input.
const localTime = "2006-01-02T15:04"

const maxFixedCents = 100_000_00

var (
	errNotFound  = errors.New("not found")
	errNameTaken = errors.New("group name taken")
	errNoGroup   = errors.New("group no longer exists")
	errNoItem    = errors.New("item no longer exists")
)

type querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

// Active returns the promotions that apply at the given moment, by menu item.
// The start is included and the end isn't.
func Active(ctx context.Context, db querier, now time.Time) (map[int64][]pricing.Promotion, error) {
	rows, err := db.Query(ctx, `SELECT pi.menu_item_id, p.name, p.discount_type, p.discount_value, p.ends_at
		FROM promotions p JOIN promotion_items pi ON pi.promotion_id = p.id
		WHERE p.starts_at <= $1 AND p.ends_at > $1 ORDER BY p.id`, now)
	if err != nil {
		return nil, err
	}
	active := map[int64][]pricing.Promotion{}
	var item int64
	var p pricing.Promotion
	_, err = pgx.ForEachRow(rows, []any{&item, &p.Name, &p.Type, &p.Value, &p.EndsAt}, func() error {
		active[item] = append(active[item], p)
		return nil
	})
	return active, err
}

type Promotion struct {
	ID            int64   `json:"id"`
	GroupID       *int64  `json:"group_id"`
	Name          string  `json:"name"`
	DiscountType  string  `json:"discount_type"`
	DiscountValue int64   `json:"discount_value"`
	StartsAt      string  `json:"starts_at"`
	EndsAt        string  `json:"ends_at"`
	Status        string  `json:"status"`
	ItemIDs       []int64 `json:"item_ids"`
}

type promotionInput struct {
	GroupID       *int64  `json:"group_id"`
	Name          string  `json:"name"`
	DiscountType  string  `json:"discount_type"`
	DiscountValue int64   `json:"discount_value"`
	StartsAt      string  `json:"starts_at"`
	EndsAt        string  `json:"ends_at"`
	ItemIDs       []int64 `json:"item_ids"`

	starts, ends time.Time
}

func (in *promotionInput) validate(loc *time.Location) map[string]string {
	fields := map[string]string{}
	in.Name = strings.TrimSpace(in.Name)
	if msg := validate.Name(in.Name, "Name"); msg != "" {
		fields["name"] = msg
	}
	switch {
	case in.DiscountType != pricing.Percent && in.DiscountType != pricing.Fixed:
		fields["discount_type"] = "Choose a discount type."
	case in.DiscountValue <= 0:
		fields["discount_value"] = "Discount must be more than 0."
	case in.DiscountType == pricing.Percent && in.DiscountValue > 100:
		fields["discount_value"] = "Discount must be 100% or less."
	case in.DiscountType == pricing.Fixed && in.DiscountValue > maxFixedCents:
		fields["discount_value"] = "Discount must be $100,000 or less."
	}
	readTime := func(value, field, label string) time.Time {
		t, err := time.ParseInLocation(localTime, value, loc)
		if value == "" {
			fields[field] = label + " is required."
		} else if err != nil || t.Year() < 2000 {
			fields[field] = "Enter a valid date and time."
		}
		return t
	}
	in.starts = readTime(in.StartsAt, "starts_at", "Start")
	in.ends = readTime(in.EndsAt, "ends_at", "End")
	if fields["starts_at"] == "" && fields["ends_at"] == "" && !in.ends.After(in.starts) {
		fields["ends_at"] = "End must be after the start."
	}
	slices.Sort(in.ItemIDs)
	in.ItemIDs = slices.Compact(in.ItemIDs)
	if len(in.ItemIDs) == 0 {
		fields["item_ids"] = "Choose at least one item."
	}
	return fields
}

type Group struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

type groupInput struct {
	Name        string `json:"name"`
	Description string `json:"description"`
}

func (in *groupInput) validate() map[string]string {
	in.Name = strings.TrimSpace(in.Name)
	in.Description = strings.TrimSpace(in.Description)
	fields := map[string]string{}
	if msg := validate.Name(in.Name, "Name"); msg != "" {
		fields["name"] = msg
	}
	if msg := validate.Text(in.Description, "Description", 500); msg != "" {
		fields["description"] = msg
	}
	return fields
}

type Service struct {
	db  *pgxpool.Pool
	loc *time.Location
}

func New(db *pgxpool.Pool, loc *time.Location) *Service { return &Service{db, loc} }

// find returns one promotion, or all of them when id is 0. Removed menu items
// are left out.
func (s *Service) find(ctx context.Context, id int64) ([]Promotion, error) {
	rows, err := s.db.Query(ctx, `SELECT p.id, p.group_id, p.name, p.discount_type, p.discount_value, p.starts_at, p.ends_at,
			COALESCE(array_agg(mi.id ORDER BY lower(mi.name), mi.id) FILTER (WHERE mi.id IS NOT NULL), '{}')
		FROM promotions p
		LEFT JOIN promotion_items pi ON pi.promotion_id = p.id
		LEFT JOIN menu_items mi ON mi.id = pi.menu_item_id AND mi.archived_at IS NULL
		WHERE $1 = 0 OR p.id = $1
		GROUP BY p.id ORDER BY p.starts_at DESC, p.id DESC`, id)
	if err != nil {
		return nil, err
	}
	now := time.Now()
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Promotion, error) {
		var p Promotion
		var starts, ends time.Time
		err := row.Scan(&p.ID, &p.GroupID, &p.Name, &p.DiscountType, &p.DiscountValue, &starts, &ends, &p.ItemIDs)
		p.StartsAt, p.EndsAt = starts.In(s.loc).Format(localTime), ends.In(s.loc).Format(localTime)
		switch {
		case now.Before(starts):
			p.Status = "scheduled"
		case now.Before(ends):
			p.Status = "active"
		default:
			p.Status = "ended"
		}
		return p, err
	})
}

func (s *Service) save(ctx context.Context, id int64, in promotionInput) (Promotion, error) {
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		args := []any{in.GroupID, in.Name, in.DiscountType, in.DiscountValue, in.starts, in.ends}
		sql := `INSERT INTO promotions (group_id, name, discount_type, discount_value, starts_at, ends_at)
			VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`
		if id != 0 {
			sql = `UPDATE promotions SET group_id = $1, name = $2, discount_type = $3, discount_value = $4,
				starts_at = $5, ends_at = $6 WHERE id = $7 RETURNING id`
			args = append(args, id)
		}
		if err := tx.QueryRow(ctx, sql, args...).Scan(&id); errors.Is(err, pgx.ErrNoRows) {
			return errNotFound
		} else if hasCode(err, "23503") { // foreign key
			return errNoGroup
		} else if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM promotion_items WHERE promotion_id = $1`, id); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, `INSERT INTO promotion_items (promotion_id, menu_item_id)
			SELECT $1, id FROM menu_items WHERE id = ANY($2) AND archived_at IS NULL`, id, in.ItemIDs)
		if err == nil && tag.RowsAffected() != int64(len(in.ItemIDs)) {
			return errNoItem
		}
		return err
	})
	if err != nil {
		return Promotion{}, err
	}
	found, err := s.find(ctx, id)
	if err != nil {
		return Promotion{}, err
	}
	if len(found) == 0 {
		return Promotion{}, errNotFound
	}
	return found[0], nil
}

func (s *Service) remove(ctx context.Context, id int64) error {
	return s.deleteRow(ctx, `DELETE FROM promotions WHERE id = $1`, id)
}

func (s *Service) groups(ctx context.Context) ([]Group, error) {
	rows, err := s.db.Query(ctx, `SELECT id, name, description FROM promotion_groups ORDER BY lower(name)`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Group])
}

func (s *Service) saveGroup(ctx context.Context, id int64, in groupInput) (Group, error) {
	args := []any{in.Name, in.Description}
	sql := `INSERT INTO promotion_groups (name, description) VALUES ($1, $2) RETURNING id`
	if id != 0 {
		sql = `UPDATE promotion_groups SET name = $1, description = $2 WHERE id = $3 RETURNING id`
		args = append(args, id)
	}
	err := s.db.QueryRow(ctx, sql, args...).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Group{}, errNotFound
	} else if hasCode(err, "23505") { // unique
		return Group{}, errNameTaken
	}
	return Group{id, in.Name, in.Description}, err
}

func (s *Service) removeGroup(ctx context.Context, id int64) error {
	return s.deleteRow(ctx, `DELETE FROM promotion_groups WHERE id = $1`, id)
}

func (s *Service) deleteRow(ctx context.Context, sql string, id int64) error {
	tag, err := s.db.Exec(ctx, sql, id)
	if err == nil && tag.RowsAffected() == 0 {
		return errNotFound
	}
	return err
}

func hasCode(err error, code string) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == code
}
