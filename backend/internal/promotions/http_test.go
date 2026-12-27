package promotions_test

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"restaurant/internal/apptest"
	"restaurant/internal/promotions"
)

const (
	path       = "/api/v1/admin/promotions"
	groupsPath = "/api/v1/admin/promotion-groups"
)

func addItem(t *testing.T, a *apptest.App, name string) (id int64) {
	t.Helper()
	err := a.DB.QueryRow(context.Background(), `INSERT INTO menu_items (name, price_cents) VALUES ($1, 1000) RETURNING id`, name).Scan(&id)
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func body(item int64, edits ...string) string {
	b := fmt.Sprintf(`{"group_id":null,"name":"Summer","discount_type":"percent","discount_value":10,"starts_at":"2026-06-01T09:00","ends_at":"2026-06-01T18:00","item_ids":[%d]}`, item)
	return strings.NewReplacer(edits...).Replace(b)
}

func TestManagePromotions(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	burger, soda := addItem(t, a, "Burger"), addItem(t, a, "Soda")

	a.Want(a.Do("POST", groupsPath, `{"name":" Seasonal ","description":""}`, admin), 201, `{"id":1,"name":"Seasonal","description":""}`)
	a.Want(a.Do("POST", path, body(burger, `"group_id":null`, `"group_id":1`), admin), 201,
		`"group_id":1,"name":"Summer","discount_type":"percent","discount_value":10,"starts_at":"2026-06-01T09:00","ends_at":"2026-06-01T18:00","status":"ended"`)

	// Times are the restaurant's, five hours behind UTC in tests.
	var starts time.Time
	if err := a.DB.QueryRow(context.Background(), `SELECT starts_at FROM promotions`).Scan(&starts); err != nil || !starts.Equal(time.Date(2026, 6, 1, 14, 0, 0, 0, time.UTC)) {
		t.Fatalf("starts at %v, %v", starts, err)
	}

	a.Want(a.Do("PUT", path+"/1", body(soda, `"percent"`, `"fixed"`, "2026-06-01T18", "2999-06-01T18"), admin), 200,
		fmt.Sprintf(`"group_id":null,"name":"Summer","discount_type":"fixed","discount_value":10,"starts_at":"2026-06-01T09:00","ends_at":"2999-06-01T18:00","status":"active","item_ids":[%d]`, soda))
	a.Want(a.Do("PUT", path+"/1", body(soda, "2026-06-01", "2999-06-01"), admin), 200, `"status":"scheduled"`)

	a.Want(a.Do("DELETE", path+"/1", "", admin), 204, "")
	a.Want(a.Do("GET", path, "", admin), 200, `{"promotions":[],"time_zone":"UTC-5"}`)
	for _, id := range []string{"1", "0", "abc"} {
		a.Want(a.Do("DELETE", path+"/"+id, "", admin), 404, "")
		a.Want(a.Do("PUT", path+"/"+id, body(soda), admin), 404, "")
	}
}

func TestInvalidPromotions(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	id := addItem(t, a, "Burger")
	ids := fmt.Sprintf(`"item_ids":[%d]`, id)
	for _, tc := range []struct{ from, to, want string }{
		{`"Summer"`, `"  "`, `"name":"Name is required."`},
		{`"percent"`, `"half"`, `"discount_type"`},
		{`_value":10`, `_value":0`, `"discount_value":"Discount must be more than 0."`},
		{`_value":10`, `_value":-5`, `"discount_value"`},
		{`_value":10`, `_value":101`, `"discount_value":"Discount must be 100% or less."`},
		{`"percent","discount_value":10`, `"fixed","discount_value":10000001`, `"discount_value"`},
		{`"2026-06-01T09:00"`, `""`, `"starts_at":"Start is required."`},
		{`"2026-06-01T18:00"`, `"tomorrow"`, `"ends_at":"Enter a valid date and time."`},
		{`"2026-06-01T18:00"`, `"2026-02-30T18:00"`, `"ends_at":"Enter a valid date and time."`},
		{"T18:00", "T09:00", `"ends_at":"End must be after the start."`},
		{"T18:00", "T08:59", `"ends_at":"End must be after the start."`},
		{ids, `"item_ids":[]`, `"item_ids":"Choose at least one item."`},
		{ids, `"item_ids":[99]`, `"item_ids":"One of these items is no longer on the menu."`},
		{`"group_id":null`, `"group_id":99`, `"group_id":"This group no longer exists."`},
	} {
		a.Want(a.Do("POST", path, body(id, tc.from, tc.to), admin), 422, tc.want)
	}
	a.Want(a.Do("GET", path, "", admin), 200, `"promotions":[]`)
}

func TestActive(t *testing.T) {
	a := apptest.New(t)
	id := addItem(t, a, "Burger")
	a.Want(a.Do("POST", path, body(id), a.Admin()), 201, "")
	start, end := time.Date(2026, 6, 1, 14, 0, 0, 0, time.UTC), time.Date(2026, 6, 1, 23, 0, 0, 0, time.UTC)
	for _, tc := range []struct {
		at   time.Time
		want int
	}{
		{start.Add(-time.Second), 0}, {start, 1}, {end.Add(-time.Second), 1}, {end, 0}, {end.AddDate(1, 0, 0), 0},
	} {
		active, err := promotions.Active(context.Background(), a.DB, tc.at)
		if err != nil || len(active[id]) != tc.want {
			t.Errorf("at %v: %d active, want %d (%v)", tc.at, len(active[id]), tc.want, err)
		}
	}
}

func TestGroups(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	id := addItem(t, a, "Burger")
	a.Want(a.Do("POST", groupsPath, `{"name":"Seasonal","description":""}`, admin), 201, "")
	a.Want(a.Do("POST", groupsPath, `{"name":"Lunch","description":""}`, admin), 201, "")
	a.Want(a.Do("POST", groupsPath, `{"name":"SEASONAL","description":""}`, admin), 409, `"name":"Another group already has this name."`)
	a.Want(a.Do("POST", groupsPath, `{"name":" ","description":""}`, admin), 422, "Name is required.")
	a.Want(a.Do("PUT", groupsPath+"/2", `{"name":"Seasonal","description":""}`, admin), 409, "name_taken")
	a.Want(a.Do("PUT", groupsPath+"/2", `{"name":"Dinner","description":"After 6"}`, admin), 200, `"Dinner"`)
	a.Want(a.Do("GET", groupsPath, "", admin), 200, `{"groups":[{"id":2,"name":"Dinner","description":"After 6"},{"id":1,`)

	a.Want(a.Do("POST", path, body(id, `"group_id":null`, `"group_id":1`), admin), 201, `"group_id":1`)
	a.Want(a.Do("DELETE", groupsPath+"/1", "", admin), 204, "")
	a.Want(a.Do("GET", path, "", admin), 200, `"group_id":null,"name":"Summer"`)
	a.Want(a.Do("DELETE", groupsPath+"/1", "", admin), 404, "")
}

func TestPermissions(t *testing.T) {
	a := apptest.New(t)
	ana := a.Customer("ana@example.com")
	for _, base := range []string{path, groupsPath} {
		for _, r := range [][2]string{{"GET", ""}, {"POST", ""}, {"PUT", "/1"}, {"DELETE", "/1"}} {
			a.Want(a.Do(r[0], base+r[1], "", nil), 401, "")
			a.Want(a.Do(r[0], base+r[1], "", ana), 403, "")
		}
	}
}
