package orders_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"restaurant/internal/apptest"
	"restaurant/internal/orders"
)

const (
	ordersPath = "/api/v1/orders"
	adminPath  = "/api/v1/admin/orders"
)

func addItem(t *testing.T, a *apptest.App, name string, cents int) (id int64) {
	t.Helper()
	err := a.DB.QueryRow(context.Background(), `INSERT INTO menu_items (name, price_cents) VALUES ($1, $2) RETURNING id`, name, cents).Scan(&id)
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func exec(t *testing.T, a *apptest.App, sql string, args ...any) {
	t.Helper()
	if _, err := a.DB.Exec(context.Background(), sql, args...); err != nil {
		t.Fatal(err)
	}
}

func place(t *testing.T, a *apptest.App, customer *http.Cookie, item int64, cents int) orders.Order {
	t.Helper()
	w := a.Do("POST", ordersPath, fmt.Sprintf(`{"lines":[{"menu_item_id":%d,"quantity":1}],"expected_total_cents":%d}`, item, cents), customer)
	a.Want(w, 201, `"status":"pending"`)
	var o orders.Order
	if err := json.Unmarshal(w.Body.Bytes(), &o); err != nil {
		t.Fatal(err)
	}
	return o
}

func path(base string, o orders.Order, action string) string {
	return fmt.Sprintf("%s/%d%s", base, o.ID, action)
}

func TestPlaceOrder(t *testing.T) {
	a := apptest.New(t)
	ana := a.Customer("ana@example.com")
	burger, soda := addItem(t, a, "Burger", 1250), addItem(t, a, "Soda", 250)
	lines := fmt.Sprintf(`"lines":[{"menu_item_id":%d,"quantity":2},{"menu_item_id":%d,"quantity":3}]`, burger, soda)

	const totals = `"subtotal_cents":3250,"discount_cents":0,"total_cents":3250`
	a.Want(a.Do("POST", ordersPath+"/quote", `{`+lines+`}`, ana), 200, totals)
	a.Want(a.Do("GET", ordersPath, "", ana), 200, `{"next_cursor":null,"orders":[]}`)
	a.Want(a.Do("POST", ordersPath, `{`+lines+`,"expected_total_cents":1}`, ana), 409, "total_changed")
	a.Want(a.Do("POST", ordersPath, `{`+lines+`,"expected_total_cents":3250}`, ana), 201, totals)

	exec(t, a, `UPDATE menu_items SET name = 'Changed', price_cents = 9999, archived_at = now()`)
	body := a.Do("GET", ordersPath, "", ana)
	a.Want(body, 200, totals)
	a.Want(body, 200, `"lines":[{"name":"Burger","unit_price_cents":1250,"unit_discount_cents":0,"promotion_name":"","quantity":2,"components":[]},{"name":"Soda","unit_price_cents":250,"unit_discount_cents":0,"promotion_name":"","quantity":3,"components":[]}]`)
}

func TestRepeatedRequestPlacesOneOrder(t *testing.T) {
	a := apptest.New(t)
	ana, ben := a.Customer("ana@example.com"), a.Customer("ben@example.com")
	item := addItem(t, a, "Burger", 1250)
	send := func(who *http.Cookie, key string) *httptest.ResponseRecorder {
		return a.Do("POST", ordersPath, fmt.Sprintf(`{"lines":[{"menu_item_id":%d,"quantity":1}],"expected_total_cents":1250,"request_key":"%s"}`, item, key), who)
	}
	count := func(want int) {
		t.Helper()
		var got int
		if err := a.DB.QueryRow(context.Background(), `SELECT count(*) FROM orders`).Scan(&got); err != nil {
			t.Fatal(err)
		}
		if got != want {
			t.Fatalf("got %d orders, want %d", got, want)
		}
	}

	var wg sync.WaitGroup
	for range 10 {
		wg.Go(func() { a.Want(send(ana, "one"), 201, `"total_cents":1250`) })
	}
	wg.Wait()
	count(1)

	exec(t, a, `UPDATE menu_items SET is_available = FALSE`)
	a.Want(send(ana, "one"), 201, `"name":"Burger"`)
	exec(t, a, `UPDATE menu_items SET is_available = TRUE`)
	count(1)

	a.Want(send(ana, "two"), 201, "")
	a.Want(send(ben, "one"), 201, `"customer_name"`)
	a.Want(send(ana, ""), 201, "")
	a.Want(send(ana, ""), 201, "")
	count(5)
	a.Want(send(ana, strings.Repeat("a", 65)), 422, "too long")

	var again orders.Order
	if err := json.Unmarshal(send(ana, "one").Body.Bytes(), &again); err != nil {
		t.Fatal(err)
	}
	a.Want(a.Do("POST", path(ordersPath, again, "/cancel"), "", ana), 200, "cancelled")
	a.Want(send(ana, "one"), 201, `"status":"pending"`)
	count(6)
}

func TestUnavailableItems(t *testing.T) {
	a := apptest.New(t)
	ana := a.Customer("ana@example.com")
	burger, soda, pie := addItem(t, a, "Burger", 1250), addItem(t, a, "Soda", 250), addItem(t, a, "Pie", 400)
	exec(t, a, `UPDATE menu_items SET is_available = FALSE WHERE id = $1`, soda)
	exec(t, a, `UPDATE menu_items SET archived_at = now() WHERE id = $1`, pie)

	for name, id := range map[string]int64{"Soda": soda, "Pie": pie, "Unknown item": 999} {
		lines := fmt.Sprintf(`"lines":[{"menu_item_id":%d,"quantity":1},{"menu_item_id":%d,"quantity":1}]`, burger, id)
		w := a.Do("POST", ordersPath+"/quote", `{`+lines+`}`, ana)
		a.Want(w, 200, `"total_cents":1250`)
		a.Want(w, 200, `"is_available":false`)
		a.Want(a.Do("POST", ordersPath, `{`+lines+`,"expected_total_cents":1250}`, ana), 409, "No longer available: "+name)
	}
	a.Want(a.Do("GET", ordersPath, "", ana), 200, `"orders":[]`)
}

func TestInvalidOrders(t *testing.T) {
	a := apptest.New(t)
	ana := a.Customer("ana@example.com")
	id := addItem(t, a, "Burger", 1250)
	line := func(quantity string) string { return fmt.Sprintf(`{"menu_item_id":%d,"quantity":%s}`, id, quantity) }
	many := make([]string, 51)
	for i := range many {
		many[i] = fmt.Sprintf(`{"menu_item_id":%d,"quantity":1}`, i+1)
	}
	for lines, want := range map[string]string{
		"":               "empty",
		`{"quantity":1}`: "either an item or a combo",
		`{"menu_item_id":1,"combo_id":1,"quantity":1}`: "either an item or a combo",
		line("0"):                   "between 1 and 99",
		line("-1"):                  "between 1 and 99",
		line("100"):                 "between 1 and 99",
		line("1") + "," + line("2"): "only appear once",
		strings.Join(many, ","):     "at most 50",
	} {
		a.Want(a.Do("POST", ordersPath, `{"lines":[`+lines+`],"expected_total_cents":0}`, ana), 422, want)
		a.Want(a.Do("POST", ordersPath+"/quote", `{"lines":[`+lines+`]}`, ana), 422, want)
	}
	a.Want(a.Do("POST", ordersPath, `{"lines":[`+line("1")+`]}`, ana), 422, "expected total")
	a.Want(a.Do("POST", ordersPath, `{"lines":[`+line("1.5")+`],"expected_total_cents":0}`, ana), 400, "bad_json")
	a.Want(a.Do("POST", ordersPath, fmt.Sprintf(`{"lines":[{"menu_item_id":%d,"quantity":1,"unit_price_cents":1}],"expected_total_cents":1}`, id), ana), 400, "bad_json")
}

func TestStatusChanges(t *testing.T) {
	a := apptest.New(t)
	admin, ana := a.Admin(), a.Customer("ana@example.com")
	item := addItem(t, a, "Burger", 1250)

	allowed := map[string]map[string]string{
		"pending":   {"accept": "accepted", "reject": "rejected", "cancel": "cancelled"},
		"accepted":  {"prepare": "preparing", "cancel": "cancelled"},
		"preparing": {"complete": "completed"},
		"completed": {}, "rejected": {}, "cancelled": {},
	}
	for from, changes := range allowed {
		for _, action := range []string{"accept", "reject", "prepare", "complete", "cancel"} {
			o := place(t, a, ana, item, 1250)
			exec(t, a, `UPDATE orders SET status = $2, rejection_reason = CASE WHEN $2 = 'rejected' THEN 'Closed' END WHERE id = $1`, o.ID, from)
			base, who, body := adminPath, admin, ""
			if action == "cancel" {
				base, who = ordersPath, ana
			}
			if action == "reject" {
				body = `{"reason":"No stock"}`
			}
			w := a.Do("POST", path(base, o, "/"+action), body, who)
			if to, ok := changes[action]; ok {
				a.Want(w, 200, `"status":"`+to+`"`)
			} else {
				a.Want(w, 409, "This order is already "+from)
				a.Want(a.Do("GET", path(ordersPath, o, ""), "", ana), 200, `"status":"`+from+`"`)
			}
		}
	}
}

func TestRejectNeedsReason(t *testing.T) {
	a := apptest.New(t)
	admin, ana := a.Admin(), a.Customer("ana@example.com")
	o := place(t, a, ana, addItem(t, a, "Burger", 1250), 1250)
	for _, reason := range []string{"", "  ", `\n\t`, "\u200b", strings.Repeat("a", 501)} {
		a.Want(a.Do("POST", path(adminPath, o, "/reject"), `{"reason":"`+reason+`"}`, admin), 422, `"reason":"Reason`)
	}
	a.Want(a.Do("POST", path(adminPath, o, "/reject"), `{"reason":" Out of beef "}`, admin), 200, "")
	a.Want(a.Do("GET", path(ordersPath, o, ""), "", ana), 200, `"status":"rejected","rejection_reason":"Out of beef"`)
}

func TestCancelWhilePreparing(t *testing.T) {
	a := apptest.New(t)
	admin, ana := a.Admin(), a.Customer("ana@example.com")
	item := addItem(t, a, "Burger", 1250)
	for range 20 {
		o := place(t, a, ana, item, 1250)
		a.Want(a.Do("POST", path(adminPath, o, "/accept"), "", admin), 200, "accepted")
		var cancelled, prepared int
		var wg sync.WaitGroup
		wg.Go(func() { cancelled = a.Do("POST", path(ordersPath, o, "/cancel"), "", ana).Code })
		wg.Go(func() { prepared = a.Do("POST", path(adminPath, o, "/prepare"), "", admin).Code })
		wg.Wait()
		if cancelled+prepared != 200+409 {
			t.Fatalf("cancel: %d, prepare: %d", cancelled, prepared)
		}
	}
}

func TestPermissions(t *testing.T) {
	a := apptest.New(t)
	admin, ana, ben := a.Admin(), a.Customer("ana@example.com"), a.Customer("ben@example.com")
	o := place(t, a, ana, addItem(t, a, "Burger", 1250), 1250)

	a.Want(a.Do("GET", path(ordersPath, o, ""), "", ben), 404, "")
	a.Want(a.Do("POST", path(ordersPath, o, "/cancel"), "", ben), 404, "")
	a.Want(a.Do("GET", ordersPath, "", ben), 200, `"orders":[]`)
	for _, id := range []string{"0", "-1", "abc", "999"} {
		a.Want(a.Do("GET", ordersPath+"/"+id, "", ana), 404, "Order not found.")
	}

	customerOnly := [][2]string{{"GET", ordersPath}, {"POST", ordersPath}, {"POST", ordersPath + "/quote"},
		{"GET", path(ordersPath, o, "")}, {"POST", path(ordersPath, o, "/cancel")}}
	for _, r := range customerOnly {
		a.Want(a.Do(r[0], r[1], "", nil), 401, "")
		a.Want(a.Do(r[0], r[1], "", admin), 403, "")
	}
	adminOnly := [][2]string{{"GET", adminPath}, {"GET", path(adminPath, o, "")}, {"POST", path(adminPath, o, "/accept")},
		{"POST", path(adminPath, o, "/reject")}, {"POST", path(adminPath, o, "/prepare")}, {"POST", path(adminPath, o, "/complete")}}
	for _, r := range adminOnly {
		a.Want(a.Do(r[0], r[1], "", nil), 401, "")
		a.Want(a.Do(r[0], r[1], "", ana), 403, "")
	}
	a.Want(a.Do("GET", path(ordersPath, o, ""), "", ana), 200, `"status":"pending"`)
}

func TestAdminList(t *testing.T) {
	a := apptest.New(t)
	admin, ana := a.Admin(), a.Customer("ana@example.com")
	item := addItem(t, a, "Burger", 1250)
	first := place(t, a, ana, item, 1250)
	for range 50 {
		place(t, a, ana, item, 1250)
	}
	a.Want(a.Do("POST", path(adminPath, first, "/accept"), "", admin), 200, "")

	var page struct {
		Orders     []orders.Order
		NextCursor *int64 `json:"next_cursor"`
	}
	get := func(query string) {
		t.Helper()
		page.Orders, page.NextCursor = nil, nil
		w := a.Do("GET", adminPath+query, "", admin)
		a.Want(w, 200, "")
		if err := json.Unmarshal(w.Body.Bytes(), &page); err != nil {
			t.Fatal(err)
		}
	}
	get("")
	if len(page.Orders) != 50 || page.NextCursor == nil || page.Orders[0].ID < page.Orders[49].ID || page.Orders[0].CustomerName != "Test User" {
		t.Fatalf("first page: %d orders, next %v", len(page.Orders), page.NextCursor)
	}
	get(fmt.Sprintf("?cursor=%d", *page.NextCursor))
	if len(page.Orders) != 1 || page.Orders[0].ID != first.ID || page.NextCursor != nil {
		t.Fatalf("last page: %+v", page)
	}
	get("?status=accepted&status=preparing")
	if len(page.Orders) != 1 || page.Orders[0].Status != "accepted" {
		t.Fatalf("filtered: %+v", page)
	}
	get("?sort=oldest")
	if len(page.Orders) != 50 || page.NextCursor == nil || page.Orders[0].ID != first.ID {
		t.Fatalf("oldest first: %d orders, next %v", len(page.Orders), page.NextCursor)
	}
	last := page.Orders[49].ID
	get(fmt.Sprintf("?sort=oldest&cursor=%d", *page.NextCursor))
	if len(page.Orders) != 1 || page.Orders[0].ID <= last || page.NextCursor != nil {
		t.Fatalf("oldest first, last page: %+v", page)
	}
	a.Want(a.Do("GET", adminPath+"?sort=price", "", admin), 422, "")
	a.Want(a.Do("GET", adminPath+"?status=lost", "", admin), 422, "")
	a.Want(a.Do("GET", adminPath+"?cursor=x", "", admin), 422, "")
}
