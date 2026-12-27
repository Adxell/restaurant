package pricing

import "testing"

func TestBest(t *testing.T) {
	percent := func(name string, v int64) Promotion { return Promotion{Name: name, Type: Percent, Value: v} }
	fixed := func(name string, v int64) Promotion { return Promotion{Name: name, Type: Fixed, Value: v} }
	for name, tc := range map[string]struct {
		price      int64
		promotions []Promotion
		want       string
		discount   int64
	}{
		"none":                       {1000, nil, "", 0},
		"percent":                    {1250, []Promotion{percent("a", 10)}, "a", 125},
		"rounds half a cent up":      {250, []Promotion{percent("a", 15)}, "a", 38},
		"rounds down":                {333, []Promotion{percent("a", 10)}, "a", 33},
		"everything off":             {999, []Promotion{percent("a", 100)}, "a", 999},
		"fixed":                      {1250, []Promotion{fixed("a", 200)}, "a", 200},
		"fixed over the price":       {250, []Promotion{fixed("a", 300)}, "a", 250},
		"fixed wins on cheap items":  {1000, []Promotion{percent("a", 10), fixed("b", 200)}, "b", 200},
		"percent wins on dear items": {5000, []Promotion{percent("a", 10), fixed("b", 200)}, "a", 500},
		"never added together":       {1000, []Promotion{percent("a", 10), percent("b", 20), fixed("c", 50)}, "b", 200},
		"first wins a tie":           {1000, []Promotion{percent("a", 10), fixed("b", 100)}, "a", 100},
		"less than half a cent":      {10, []Promotion{percent("a", 1)}, "", 0},
	} {
		if p, d := Best(tc.price, tc.promotions); p.Name != tc.want || d != tc.discount {
			t.Errorf("%s: got %q %d, want %q %d", name, p.Name, d, tc.want, tc.discount)
		}
	}
}
