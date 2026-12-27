package menu

import (
	"context"
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5"

	"restaurant/internal/httpx"
)

const (
	maxComboItems    = 20
	maxComboQuantity = 20
)

var errNoItem = errors.New("combo item no longer exists")

type Combo struct {
	ID          int64       `json:"id"`
	Name        string      `json:"name"`
	Description string      `json:"description"`
	PriceCents  int64       `json:"price_cents"`
	IsAvailable bool        `json:"is_available"`
	Items       []ComboItem `json:"items"`
}

type ComboItem struct {
	MenuItemID int64  `json:"menu_item_id"`
	Name       string `json:"name"`
	Image      string `json:"image"`
	Quantity   int64  `json:"quantity"`
}

type comboInput struct {
	itemInput
	Items []struct {
		MenuItemID int64 `json:"menu_item_id"`
		Quantity   int64 `json:"quantity"`
	} `json:"items"`
}

func (in *comboInput) validate() map[string]string {
	fields := in.itemInput.validate()
	seen := map[int64]bool{}
	var units int64
	for _, item := range in.Items {
		if item.Quantity < 1 || item.Quantity > maxComboQuantity {
			fields["items"] = "Quantities must be between 1 and 20."
			return fields
		}
		if seen[item.MenuItemID] {
			fields["items"] = "Each item can only appear once."
			return fields
		}
		seen[item.MenuItemID] = true
		units += item.Quantity
	}
	if units < 2 {
		fields["items"] = "Choose at least two items, or two of the same."
	} else if len(in.Items) > maxComboItems {
		fields["items"] = "A combo can have at most 20 different items."
	}
	return fields
}

// combos returns one combo, or all of them when id is 0.
func (s *Service) combos(ctx context.Context, id int64) ([]Combo, error) {
	rows, err := s.db.Query(ctx, `SELECT c.id, c.name, c.description, c.price_cents,
			mi.is_available AND mi.archived_at IS NULL, mi.id, mi.name, mi.image, ci.quantity
		FROM combos c JOIN combo_items ci ON ci.combo_id = c.id JOIN menu_items mi ON mi.id = ci.menu_item_id
		WHERE c.archived_at IS NULL AND ($1 = 0 OR c.id = $1)
		ORDER BY lower(c.name), c.id, lower(mi.name), mi.id`, id)
	if err != nil {
		return nil, err
	}
	combos := []Combo{}
	var c Combo
	var item ComboItem
	var available bool
	_, err = pgx.ForEachRow(rows, []any{&c.ID, &c.Name, &c.Description, &c.PriceCents,
		&available, &item.MenuItemID, &item.Name, &item.Image, &item.Quantity}, func() error {
		if len(combos) == 0 || combos[len(combos)-1].ID != c.ID {
			c.IsAvailable, c.Items = true, nil
			combos = append(combos, c)
		}
		last := &combos[len(combos)-1]
		last.IsAvailable = last.IsAvailable && available
		last.Items = append(last.Items, item)
		return nil
	})
	return combos, err
}

func (s *Service) saveCombo(ctx context.Context, id int64, in comboInput) (Combo, error) {
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		args := []any{in.Name, in.Description, in.PriceCents}
		sql := `INSERT INTO combos (name, description, price_cents) VALUES ($1, $2, $3) RETURNING id`
		if id != 0 {
			sql = `UPDATE combos SET name = $1, description = $2, price_cents = $3, updated_at = now()
				WHERE id = $4 AND archived_at IS NULL RETURNING id`
			args = append(args, id)
		}
		if err := tx.QueryRow(ctx, sql, args...).Scan(&id); errors.Is(err, pgx.ErrNoRows) {
			return errNotFound
		} else if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM combo_items WHERE combo_id = $1`, id); err != nil {
			return err
		}
		ids, quantities := make([]int64, len(in.Items)), make([]int64, len(in.Items))
		for i, item := range in.Items {
			ids[i], quantities[i] = item.MenuItemID, item.Quantity
		}
		// The lock keeps the items from being removed before we finish.
		tag, err := tx.Exec(ctx, `SELECT id FROM menu_items WHERE id = ANY($1) AND archived_at IS NULL ORDER BY id FOR SHARE`, ids)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != int64(len(ids)) {
			return errNoItem
		}
		_, err = tx.Exec(ctx, `INSERT INTO combo_items (combo_id, menu_item_id, quantity)
			SELECT $1, * FROM unnest($2::bigint[], $3::int[])`, id, ids, quantities)
		return err
	})
	if err != nil {
		return Combo{}, err
	}
	found, err := s.combos(ctx, id)
	if err != nil {
		return Combo{}, err
	}
	if len(found) == 0 {
		return Combo{}, errNotFound
	}
	return found[0], nil
}

func (s *Service) removeCombo(ctx context.Context, id int64) error {
	tag, err := s.db.Exec(ctx, `UPDATE combos SET archived_at = now(), updated_at = now() WHERE id = $1 AND archived_at IS NULL`, id)
	if err == nil && tag.RowsAffected() == 0 {
		return errNotFound
	}
	return err
}

func (s *Service) getCombos(w http.ResponseWriter, r *http.Request) {
	combos, err := s.combos(r.Context(), 0)
	respond(w, http.StatusOK, map[string]any{"combos": combos}, err)
}

func (s *Service) postCombo(w http.ResponseWriter, r *http.Request) {
	if in, ok := readForm[comboInput](w, r); ok {
		combo, err := s.saveCombo(r.Context(), 0, in)
		respond(w, http.StatusCreated, combo, err)
	}
}

func (s *Service) putCombo(w http.ResponseWriter, r *http.Request) {
	id := httpx.PathID(r)
	if id == 0 {
		writeError(w, errNotFound)
		return
	}
	if in, ok := readForm[comboInput](w, r); ok {
		combo, err := s.saveCombo(r.Context(), id, in)
		respond(w, http.StatusOK, combo, err)
	}
}

func (s *Service) deleteCombo(w http.ResponseWriter, r *http.Request) {
	respond(w, http.StatusNoContent, nil, s.removeCombo(r.Context(), httpx.PathID(r)))
}
