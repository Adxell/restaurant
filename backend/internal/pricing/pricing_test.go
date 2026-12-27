package pricing

import "testing"

func TestSum(t *testing.T) {
	for name, tc := range map[string]struct {
		lines []Line
		want  Totals
	}{
		"no lines":           {nil, Totals{}},
		"quantities":         {[]Line{{1050, 0, 2}, {250, 0, 3}}, Totals{2850, 0, 2850}},
		"discount per unit":  {[]Line{{1050, 105, 2}, {250, 0, 1}}, Totals{2350, 210, 2140}},
		"free":               {[]Line{{250, 250, 4}}, Totals{1000, 1000, 0}},
		"discount too large": {[]Line{{250, 900, 2}, {100, 0, 1}}, Totals{600, 500, 100}},
		"no rounding":        {[]Line{{10, 0, 3}, {29, 0, 3}}, Totals{117, 0, 117}},
		"largest order":      {[]Line{{100_000_00, 0, 99 * 50}}, Totals{49_500_000_000, 0, 49_500_000_000}},
	} {
		if got := Sum(tc.lines); got != tc.want {
			t.Errorf("%s: got %+v, want %+v", name, got, tc.want)
		}
	}
}
