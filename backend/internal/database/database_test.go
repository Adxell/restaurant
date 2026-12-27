package database_test

import (
	"context"
	"errors"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"

	"restaurant/internal/database"
	"restaurant/internal/testdb"
)

func TestMigrationsUpDownUp(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	pool := testdb.NewMigrated(t)
	m, err := database.Migrator(pool)
	if err != nil {
		t.Fatal(err)
	}
	defer m.Close()
	if _, err := m.DownTo(ctx, 0); err != nil {
		t.Fatalf("down: %v", err)
	}
	var left int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM pg_tables
		WHERE schemaname = 'public' AND tablename <> 'goose_db_version'`).Scan(&left); err != nil {
		t.Fatal(err)
	}
	if left != 0 {
		t.Fatalf("%d tables left after down", left)
	}
	if _, err := m.Up(ctx); err != nil {
		t.Fatalf("up again: %v", err)
	}
}

func TestSchemaConstraints(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	pool := testdb.NewMigrated(t)
	for _, q := range []string{
		`INSERT INTO users (email, password_hash, first_name, last_name, date_of_birth)
			VALUES ('ana@example.com', 'x', 'Ana', 'Diaz', '1990-01-01')`,
		`INSERT INTO menu_items (name, price_cents) VALUES ('Soda', 250)`,
		`INSERT INTO combos (name, price_cents) VALUES ('Lunch', 900)`,
		`INSERT INTO orders (user_id, subtotal_cents, discount_cents, total_cents) VALUES (1, 250, 0, 250)`,
		`INSERT INTO orders (user_id, status, rejection_reason, subtotal_cents, discount_cents, total_cents)
			VALUES (1, 'rejected', 'Out of bread', 250, 0, 250)`,
	} {
		if _, err := pool.Exec(ctx, q); err != nil {
			t.Fatalf("valid row refused: %v\n%s", err, q)
		}
	}

	const unique, check = "23505", "23514"
	tests := []struct{ name, code, sql string }{
		{"email differs only in case", unique, `INSERT INTO users (email, password_hash, first_name, last_name, date_of_birth)
			VALUES ('ANA@example.com', 'x', 'Ana', 'Diaz', '1990-01-01')`},
		{"blank first name", check, `INSERT INTO users (email, password_hash, first_name, last_name, date_of_birth)
			VALUES ('b@example.com', 'x', E' \t', 'Diaz', '1990-01-01')`},
		{"unknown role", check, `INSERT INTO users (email, password_hash, first_name, last_name, date_of_birth, role)
			VALUES ('c@example.com', 'x', 'C', 'D', '1990-01-01', 'owner')`},
		{"zero price", check, `INSERT INTO menu_items (name, price_cents) VALUES ('Free', 0)`},
		{"promotion ends when it starts", check, `INSERT INTO promotions (name, discount_type, discount_value, starts_at, ends_at)
			VALUES ('P', 'percent', 10, '2026-01-01Z', '2026-01-01Z')`},
		{"percent over 100", check, `INSERT INTO promotions (name, discount_type, discount_value, starts_at, ends_at)
			VALUES ('P', 'percent', 101, '2026-01-01Z', '2026-01-02Z')`},
		{"rejected without reason", check, `UPDATE orders SET status = 'rejected' WHERE id = 1`},
		{"rejected with blank reason", check, `UPDATE orders SET status = 'rejected', rejection_reason = '  ' WHERE id = 1`},
		{"reason on an order that is not rejected", check, `UPDATE orders SET rejection_reason = 'why' WHERE id = 1`},
		{"unknown status", check, `UPDATE orders SET status = 'lost' WHERE id = 1`},
		{"total does not add up", check, `UPDATE orders SET total_cents = 1 WHERE id = 1`},
		{"line with item and combo", check, `INSERT INTO order_lines (order_id, menu_item_id, combo_id, name, unit_price_cents, quantity)
			VALUES (1, 1, 1, 'X', 100, 1)`},
		{"line with neither", check, `INSERT INTO order_lines (order_id, name, unit_price_cents, quantity) VALUES (1, 'X', 100, 1)`},
		{"discount above price", check, `INSERT INTO order_lines (order_id, menu_item_id, name, unit_price_cents, unit_discount_cents, quantity)
			VALUES (1, 1, 'X', 100, 101, 1)`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := pool.Exec(ctx, tt.sql)
			var pgErr *pgconn.PgError
			if !errors.As(err, &pgErr) || pgErr.Code != tt.code {
				t.Fatalf("want SQLSTATE %s, got %v", tt.code, err)
			}
		})
	}
}
