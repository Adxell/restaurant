package menu

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"restaurant/internal/validate"
)

// maxPriceCents ($100,000) catches typos and keeps order totals far from
// overflowing.
const maxPriceCents = 100_000_00

var (
	errNotFound = errors.New("menu item not found")
	errInCombo  = errors.New("menu item is part of a combo")
)

type Item struct {
	ID          int64          `json:"id"`
	Name        string         `json:"name"`
	Description string         `json:"description"`
	PriceCents  int64          `json:"price_cents"`
	IsAvailable bool           `json:"is_available"`
	Image       string         `json:"image"`
	Video       string         `json:"video"`
	Promotion   *ItemPromotion `json:"promotion,omitempty" db:"-"`
}

type ItemPromotion struct {
	Name          string    `json:"name"`
	DiscountCents int64     `json:"discount_cents"`
	EndsAt        time.Time `json:"ends_at"`
}

const itemColumns = "id, name, description, price_cents, is_available, image, video"

type itemInput struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	PriceCents  int64  `json:"price_cents"`
}

func (in *itemInput) validate() map[string]string {
	in.Name = strings.TrimSpace(in.Name)
	in.Description = strings.TrimSpace(in.Description)
	fields := map[string]string{}
	if msg := validate.Name(in.Name, "Name"); msg != "" {
		fields["name"] = msg
	}
	if msg := validate.Text(in.Description, "Description", 500); msg != "" {
		fields["description"] = msg
	}
	switch {
	case in.PriceCents <= 0:
		fields["price_cents"] = "Price must be more than $0."
	case in.PriceCents > maxPriceCents:
		fields["price_cents"] = "Price must be $100,000 or less."
	}
	return fields
}

type Service struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Service { return &Service{db} }

func (s *Service) list(ctx context.Context) ([]Item, error) {
	rows, err := s.db.Query(ctx, `SELECT `+itemColumns+` FROM menu_items
		WHERE archived_at IS NULL ORDER BY lower(name), id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Item])
}

func (s *Service) create(ctx context.Context, in itemInput) (Item, error) {
	return s.one(ctx, `INSERT INTO menu_items (name, description, price_cents) VALUES ($1, $2, $3)
		RETURNING `+itemColumns, in.Name, in.Description, in.PriceCents)
}

func (s *Service) update(ctx context.Context, id int64, in itemInput) (Item, error) {
	return s.one(ctx, `UPDATE menu_items SET name = $2, description = $3, price_cents = $4, updated_at = now()
		WHERE id = $1 AND archived_at IS NULL RETURNING `+itemColumns, id, in.Name, in.Description, in.PriceCents)
}

func (s *Service) setAvailable(ctx context.Context, id int64, available bool) (Item, error) {
	return s.one(ctx, `UPDATE menu_items SET is_available = $2, updated_at = now()
		WHERE id = $1 AND archived_at IS NULL RETURNING `+itemColumns, id, available)
}

func (s *Service) one(ctx context.Context, sql string, args ...any) (Item, error) {
	rows, err := s.db.Query(ctx, sql, args...)
	if err != nil {
		return Item{}, err
	}
	item, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Item])
	if errors.Is(err, pgx.ErrNoRows) {
		return Item{}, errNotFound
	}
	return item, err
}

func (s *Service) remove(ctx context.Context, id int64) error {
	return pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		// The lock also blocks saving a combo with this item until we finish.
		err := tx.QueryRow(ctx, `SELECT id FROM menu_items WHERE id = $1 AND archived_at IS NULL FOR UPDATE`, id).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			return errNotFound
		} else if err != nil {
			return err
		}
		// A separate statement, so it sees combos saved while waiting for the lock.
		var inCombo bool
		err = tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM combo_items ci JOIN combos c ON c.id = ci.combo_id
			WHERE ci.menu_item_id = $1 AND c.archived_at IS NULL)`, id).Scan(&inCombo)
		if err != nil {
			return err
		}
		if inCombo {
			return errInCombo
		}
		_, err = tx.Exec(ctx, `UPDATE menu_items SET archived_at = now(), updated_at = now() WHERE id = $1`, id)
		return err
	})
}
