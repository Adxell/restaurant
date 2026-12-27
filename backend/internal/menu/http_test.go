package menu_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"restaurant/internal/apptest"
	"restaurant/internal/menu"
)

const (
	menuPath  = "/api/v1/menu"
	itemsPath = "/api/v1/admin/menu-items"
	soda      = `{"name":"Soda","description":"","price_cents":250}`
)

func create(t *testing.T, a *apptest.App, admin *http.Cookie, body string) (menu.Item, string) {
	t.Helper()
	w := a.Do("POST", itemsPath, body, admin)
	a.Want(w, 201, "")
	var item menu.Item
	if err := json.Unmarshal(w.Body.Bytes(), &item); err != nil {
		t.Fatal(err)
	}
	return item, fmt.Sprintf("%s/%d", itemsPath, item.ID)
}

func TestManageItems(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	a.Want(a.Do("GET", menuPath, "", nil), 200, `{"combos":[],"items":[]}`)

	item, path := create(t, a, admin, `{"name":" Sandwich ","description":" Ham\nand cheese ","price_cents":1050}`)
	if want := (menu.Item{ID: item.ID, Name: "Sandwich", Description: "Ham\nand cheese", PriceCents: 1050, IsAvailable: true}); item != want {
		t.Fatalf("got %+v", item)
	}
	create(t, a, admin, `{"name":"apple pie","description":"","price_cents":400}`)
	a.Want(a.Do("GET", itemsPath, "", admin), 200, "Sandwich")

	body := a.Do("GET", menuPath, "", nil).Body.String()
	if pie, sandwich := strings.Index(body, "apple pie"), strings.Index(body, "Sandwich"); pie < 0 || sandwich < pie {
		t.Fatalf("wrong menu: %s", body)
	}

	if _, err := a.DB.Exec(context.Background(), `UPDATE menu_items SET image = 'sandwich.jpg', video = 'sandwich.mp4' WHERE id = $1`, item.ID); err != nil {
		t.Fatal(err)
	}

	a.Want(a.Do("PATCH", path+"/availability", `{"is_available":false}`, admin), 200, `"is_available":false`)
	a.Want(a.Do("PUT", path, `{"name":"Club sandwich","description":"","price_cents":1200}`, admin), 200, `"is_available":false`)
	a.Want(a.Do("GET", menuPath, "", nil), 200, `"name":"Club sandwich","description":"","price_cents":1200,"is_available":false,"image":"sandwich.jpg","video":"sandwich.mp4"`)
	a.Want(a.Do("PATCH", path+"/availability", `{"is_available":true}`, admin), 200, `"is_available":true`)

	a.Want(a.Do("DELETE", path, "", admin), 204, "")
	for _, list := range []string{menuPath, itemsPath} {
		if w := a.Do("GET", list, "", admin); strings.Contains(w.Body.String(), "Club") {
			t.Fatalf("still listed: %s", w.Body)
		}
	}
	a.Want(a.Do("PUT", path, soda, admin), 404, "not_found")
	a.Want(a.Do("PATCH", path+"/availability", `{"is_available":true}`, admin), 404, "not_found")
	a.Want(a.Do("DELETE", path, "", admin), 404, "not_found")
	var kept int
	if err := a.DB.QueryRow(context.Background(), `SELECT count(*) FROM menu_items WHERE id = $1`, item.ID).Scan(&kept); err != nil || kept != 1 {
		t.Fatalf("the row must be kept for past orders: %d %v", kept, err)
	}
}

func TestInvalidItems(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	_, path := create(t, a, admin, soda)
	tests := []struct {
		name, old, new string
		status         int
		want           string
	}{
		{"blank name", "Soda", "", 422, `"name":"Name is required."`},
		{"only spaces", "Soda", "  \\t ", 422, `"name":"Name is required."`},
		{"zero-width space", "Soda", "\u200b", 422, `"name":"Name is required."`},
		{"null character", "Soda", `So\u0000da`, 422, `"name":`},
		{"long name", "Soda", strings.Repeat("é", 101), 422, `"name":`},
		{"null character in description", `"description":""`, `"description":"a\u0000"`, 422, `"description":`},
		{"long description", `"description":""`, `"description":"` + strings.Repeat("é", 501) + `"`, 422, `"description":`},
		{"no price", `,"price_cents":250`, "", 422, `"price_cents":`},
		{"free", "250", "0", 422, `"price_cents":`},
		{"negative price", "250", "-1", 422, `"price_cents":`},
		{"price too high", "250", "10000001", 422, `"price_cents":`},
		{"fraction of a cent", "250", "250.5", 400, "bad_json"},
		{"text price", "250", `"250"`, 400, "bad_json"},
		{"unknown field", "{", `{"id":7,`, 400, "bad_json"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			body := strings.Replace(soda, tt.old, tt.new, 1)
			for _, w := range []struct{ method, path string }{{"POST", itemsPath}, {"PUT", path}} {
				if got := a.Do(w.method, w.path, body, admin); got.Code != tt.status || !strings.Contains(got.Body.String(), tt.want) {
					t.Fatalf("%s: got %d %s", w.method, got.Code, got.Body)
				}
			}
		})
	}
	a.Want(a.Do("PATCH", path+"/availability", `{}`, admin), 422, `"is_available":`)
	a.Want(a.Do("PUT", itemsPath+"/abc", soda, admin), 404, "not_found")
	a.Want(a.Do("PUT", itemsPath+"/999999", soda, admin), 404, "not_found")
	a.Want(a.Do("GET", itemsPath, "", admin), 200, `"name":"Soda","description":"","price_cents":250,"is_available":true,"image":"","video":""}]`)
}

func TestOnlyAdminsManageItems(t *testing.T) {
	a := apptest.New(t)
	_, path := create(t, a, a.Admin(), soda)
	customer := a.Customer("ana@example.com")
	for _, r := range []struct{ method, path, body string }{
		{"GET", itemsPath, ""},
		{"POST", itemsPath, soda},
		{"PUT", path, strings.Replace(soda, "250", "1", 1)},
		{"PATCH", path + "/availability", `{"is_available":false}`},
		{"DELETE", path, ""},
	} {
		a.Want(a.Do(r.method, r.path, r.body, nil), 401, "unauthenticated")
		a.Want(a.Do(r.method, r.path, r.body, customer), 403, "forbidden")
	}
	a.Want(a.Do("GET", menuPath, "", customer), 200, `"price_cents":250,"is_available":true,"image":"","video":""}]`)
}

func TestItemInComboCannotBeRemoved(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	item, path := create(t, a, admin, soda)
	ctx := context.Background()
	if _, err := a.DB.Exec(ctx, `WITH c AS (INSERT INTO combos (name, price_cents) VALUES ('Lunch', 900) RETURNING id)
		INSERT INTO combo_items SELECT id, $1, 1 FROM c`, item.ID); err != nil {
		t.Fatal(err)
	}
	a.Want(a.Do("DELETE", path, "", admin), 409, "in_combo")
	a.Want(a.Do("GET", menuPath, "", nil), 200, "Soda")

	if _, err := a.DB.Exec(ctx, `UPDATE combos SET archived_at = now()`); err != nil {
		t.Fatal(err)
	}
	a.Want(a.Do("DELETE", path, "", admin), 204, "")
}
