package pricing

type Line struct {
	UnitPriceCents    int64
	UnitDiscountCents int64
	Quantity          int64
}

type Totals struct {
	SubtotalCents int64 `json:"subtotal_cents"`
	DiscountCents int64 `json:"discount_cents"`
	TotalCents    int64 `json:"total_cents"`
}

func Sum(lines []Line) Totals {
	var t Totals
	for _, l := range lines {
		t.SubtotalCents += l.UnitPriceCents * l.Quantity
		t.DiscountCents += min(l.UnitDiscountCents, l.UnitPriceCents) * l.Quantity
	}
	t.TotalCents = t.SubtotalCents - t.DiscountCents
	return t
}
