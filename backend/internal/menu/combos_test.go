package menu_test

import (
	"fmt"
	"strings"
	"sync"
	"testing"

	"restaurant/internal/apptest"
)

const combosPath = "/api/v1/admin/combos"

func comboBody(items string) string {
	return `{"name":" Lunch ","description":"","price_cents":1200,"items":[` + items + `]}`
}

func part(id int64, quantity int) string {
	return fmt.Sprintf(`{"menu_item_id":%d,"quantity":%d}`, id, quantity)
}

func TestManageCombos(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	sandwich, sandwichPath := create(t, a, admin, `{"name":"Sandwich","description":"","price_cents":1050}`)
	drink, drinkPath := create(t, a, admin, soda)

	a.Want(a.Do("POST", combosPath, comboBody(part(sandwich.ID, 1)+","+part(drink.ID, 1)), admin), 201,
		fmt.Sprintf(`"name":"Lunch","description":"","price_cents":1200,"is_available":true,"items":[{"menu_item_id":%d,"name":"Sandwich","image":"","quantity":1},{"menu_item_id":%d,"name":"Soda","image":"","quantity":1}]`, sandwich.ID, drink.ID))
	a.Want(a.Do("GET", menuPath, "", nil), 200, `"name":"Lunch"`)

	a.Want(a.Do("PATCH", drinkPath+"/availability", `{"is_available":false}`, admin), 200, "")
	a.Want(a.Do("GET", combosPath, "", admin), 200, `"price_cents":1200,"is_available":false`)

	a.Want(a.Do("DELETE", drinkPath, "", admin), 409, "in_combo")
	a.Want(a.Do("PUT", combosPath+"/1", comboBody(part(sandwich.ID, 2)), admin), 200, `"is_available":true`)
	a.Want(a.Do("DELETE", drinkPath, "", admin), 204, "")
	a.Want(a.Do("PUT", combosPath+"/1", comboBody(part(sandwich.ID, 1)+","+part(drink.ID, 1)), admin), 422, "no longer on the menu")
	a.Want(a.Do("GET", combosPath, "", admin), 200, `"quantity":2}]`)

	a.Want(a.Do("DELETE", combosPath+"/1", "", admin), 204, "")
	a.Want(a.Do("GET", menuPath, "", nil), 200, `"combos":[]`)
	a.Want(a.Do("DELETE", sandwichPath, "", admin), 204, "")
	for _, id := range []string{"1", "99", "abc", "0"} {
		a.Want(a.Do("DELETE", combosPath+"/"+id, "", admin), 404, "")
		a.Want(a.Do("PUT", combosPath+"/"+id, comboBody(part(sandwich.ID, 2)), admin), 404, "")
	}
}

func TestInvalidCombos(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	item, _ := create(t, a, admin, soda)
	many := make([]string, 21)
	for i := range many {
		many[i] = part(int64(i+1), 1)
	}
	for items, want := range map[string]string{
		"":                "at least two",
		part(item.ID, 1):  "at least two",
		part(item.ID, 0):  "between 1 and 20",
		part(item.ID, 21): "between 1 and 20",
		part(item.ID, 1) + "," + part(item.ID, 1): "only appear once",
		part(item.ID, 1) + "," + part(99, 1):      "no longer on the menu",
		strings.Join(many, ","):                   "at most 20",
	} {
		a.Want(a.Do("POST", combosPath, comboBody(items), admin), 422, want)
	}
	a.Want(a.Do("POST", combosPath, `{"name":"  ","description":"","price_cents":0,"items":[]}`, admin), 422,
		`"fields":{"items":"Choose at least two items, or two of the same.","name":"Name is required.","price_cents":"Price must be more than $0."}`)
	a.Want(a.Do("GET", combosPath, "", admin), 200, `"combos":[]`)
}

func TestRemoveItemWhileSavingCombo(t *testing.T) {
	a := apptest.New(t)
	admin := a.Admin()
	for range 20 {
		item, path := create(t, a, admin, soda)
		var saved, removed int
		var wg sync.WaitGroup
		wg.Go(func() { saved = a.Do("POST", combosPath, comboBody(part(item.ID, 2)), admin).Code })
		wg.Go(func() { removed = a.Do("DELETE", path, "", admin).Code })
		wg.Wait()
		if !(saved == 201 && removed == 409) && !(saved == 422 && removed == 204) {
			t.Fatalf("save: %d, remove: %d", saved, removed)
		}
	}
}

func TestComboPermissions(t *testing.T) {
	a := apptest.New(t)
	ana := a.Customer("ana@example.com")
	for _, r := range [][2]string{{"GET", ""}, {"POST", ""}, {"PUT", "/1"}, {"DELETE", "/1"}} {
		a.Want(a.Do(r[0], combosPath+r[1], "", nil), 401, "")
		a.Want(a.Do(r[0], combosPath+r[1], "", ana), 403, "")
	}
}
