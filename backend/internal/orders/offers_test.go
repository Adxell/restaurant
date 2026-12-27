package orders_test

import (
	"fmt"
	"testing"

	"restaurant/internal/apptest"
)

func addPromotion(t *testing.T, a *apptest.App, name, kind string, value int, offset string, items ...int64) {
	t.Helper()
	exec(t, a, `WITH p AS (INSERT INTO promotions (name, discount_type, discount_value, starts_at, ends_at)
		VALUES ($1, $2, $3, now() - interval '1 hour' + $4::text::interval, now() + interval '1 hour' + $4::text::interval) RETURNING id)
		INSERT INTO promotion_items SELECT p.id, unnest($5::bigint[]) FROM p`, name, kind, value, offset, items)
}

func TestOrderWithPromotions(t *testing.T) {
	a := apptest.New(t)
	ana := a.Customer("ana@example.com")
	burger, soda := addItem(t, a, "Burger", 1250), addItem(t, a, "Soda", 250)
	addPromotion(t, a, "Past", "percent", 90, "-2 hours", burger)
	addPromotion(t, a, "Future", "percent", 90, "2 hours", burger)
	addPromotion(t, a, "Ten", "percent", 10, "0", burger)
	addPromotion(t, a, "Two dollars", "fixed", 200, "0", burger)

	lines := fmt.Sprintf(`"lines":[{"menu_item_id":%d,"quantity":3},{"menu_item_id":%d,"quantity":1}]`, burger, soda)
	const totals = `"subtotal_cents":4000,"discount_cents":600,"total_cents":3400`
	const line = `"name":"Burger","unit_price_cents":1250,"unit_discount_cents":200,"promotion_name":"Two dollars","quantity":3`
	w := a.Do("POST", ordersPath+"/quote", `{`+lines+`}`, ana)
	a.Want(w, 200, totals)
	a.Want(w, 200, line)
	a.Want(a.Do("GET", "/api/v1/menu", "", nil), 200, `"promotion":{"name":"Two dollars","discount_cents":200,`)

	a.Want(a.Do("POST", ordersPath, `{`+lines+`,"expected_total_cents":4000}`, ana), 409, "total_changed")
	a.Want(a.Do("POST", ordersPath, `{`+lines+`,"expected_total_cents":3400}`, ana), 201, totals)

	exec(t, a, `DELETE FROM promotions`)
	w = a.Do("GET", ordersPath, "", ana)
	a.Want(w, 200, totals)
	a.Want(w, 200, line)
	a.Want(a.Do("POST", ordersPath+"/quote", `{`+lines+`}`, ana), 200, `"total_cents":4000`)
}

func TestOrderCombo(t *testing.T) {
	a := apptest.New(t)
	admin, ana := a.Admin(), a.Customer("ana@example.com")
	burger, soda := addItem(t, a, "Burger", 1250), addItem(t, a, "Soda", 250)
	addPromotion(t, a, "Half", "percent", 50, "0", soda)
	a.Want(a.Do("POST", "/api/v1/admin/combos", fmt.Sprintf(`{"name":"Lunch","description":"","price_cents":1400,
		"items":[{"menu_item_id":%d,"quantity":1},{"menu_item_id":%d,"quantity":2}]}`, burger, soda), admin), 201, `"id":1,`)

	lines := fmt.Sprintf(`"lines":[{"combo_id":1,"quantity":2},{"menu_item_id":%d,"quantity":1}]`, soda)
	const totals = `"subtotal_cents":3050,"discount_cents":125,"total_cents":2925`
	const line = `"name":"Lunch","unit_price_cents":1400,"unit_discount_cents":0,"promotion_name":"","quantity":2,"components":[{"name":"Burger","quantity":1},{"name":"Soda","quantity":2}]`
	order := `{` + lines + `,"expected_total_cents":2925}`
	a.Want(a.Do("POST", ordersPath+"/quote", `{`+lines+`}`, ana), 200, totals)
	a.Want(a.Do("POST", ordersPath, order, ana), 201, totals)
	a.Want(a.Do("GET", ordersPath, "", ana), 200, line)
	a.Want(a.Do("GET", adminPath, "", admin), 200, line)

	exec(t, a, `UPDATE menu_items SET is_available = FALSE WHERE id = $1`, burger)
	a.Want(a.Do("POST", ordersPath, order, ana), 409, "No longer available: Lunch.")
	a.Want(a.Do("GET", "/api/v1/menu", "", nil), 200, `"price_cents":1400,"is_available":false`)
	exec(t, a, `UPDATE menu_items SET is_available = TRUE`)
	a.Want(a.Do("DELETE", "/api/v1/admin/combos/1", "", admin), 204, "")
	a.Want(a.Do("POST", ordersPath, order, ana), 409, "No longer available: Lunch.")

	exec(t, a, `UPDATE menu_items SET name = 'Changed'`)
	a.Want(a.Do("GET", ordersPath, "", ana), 200, line)
	a.Want(a.Do("POST", ordersPath, `{"lines":[{"combo_id":99,"quantity":1}],"expected_total_cents":0}`, ana), 409, "Unknown item")
}
