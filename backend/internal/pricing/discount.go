package pricing

import "time"

const (
	Percent = "percent"
	Fixed   = "fixed"
)

type Promotion struct {
	Name string
	Type string
	// Value is a whole percentage for Percent and cents for Fixed.
	Value  int64
	EndsAt time.Time
}

func (p Promotion) discount(priceCents int64) int64 {
	if p.Type == Percent {
		return min((priceCents*p.Value+50)/100, priceCents) // to the nearest cent
	}
	return min(p.Value, priceCents)
}

func Best(priceCents int64, promotions []Promotion) (Promotion, int64) {
	var best Promotion
	var most int64
	for _, p := range promotions {
		if d := p.discount(priceCents); d > most {
			best, most = p, d
		}
	}
	return best, most
}
