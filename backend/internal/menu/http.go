package menu

import (
	"errors"
	"net/http"
	"time"

	"restaurant/internal/httpx"
	"restaurant/internal/pricing"
	"restaurant/internal/promotions"
)

func (s *Service) Routes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/menu", s.getMenu)
}

// AdminRoutes adds the admin endpoints. mux must already require an admin.
func (s *Service) AdminRoutes(mux *http.ServeMux) {
	const path = "/api/v1/admin/menu-items"
	mux.HandleFunc("GET "+path, s.getItems)
	mux.HandleFunc("POST "+path, s.postItem)
	mux.HandleFunc("PUT "+path+"/{id}", s.putItem)
	mux.HandleFunc("PATCH "+path+"/{id}/availability", s.patchAvailability)
	mux.HandleFunc("DELETE "+path+"/{id}", s.deleteItem)

	const combos = "/api/v1/admin/combos"
	mux.HandleFunc("GET "+combos, s.getCombos)
	mux.HandleFunc("POST "+combos, s.postCombo)
	mux.HandleFunc("PUT "+combos+"/{id}", s.putCombo)
	mux.HandleFunc("DELETE "+combos+"/{id}", s.deleteCombo)
}

func (s *Service) getMenu(w http.ResponseWriter, r *http.Request) {
	items, err := s.list(r.Context())
	if err != nil {
		writeError(w, err)
		return
	}
	active, err := promotions.Active(r.Context(), s.db, time.Now())
	if err != nil {
		writeError(w, err)
		return
	}
	for i := range items {
		if p, discount := pricing.Best(items[i].PriceCents, active[items[i].ID]); discount > 0 {
			items[i].Promotion = &ItemPromotion{p.Name, discount, p.EndsAt}
		}
	}
	combos, err := s.combos(r.Context(), 0)
	respond(w, http.StatusOK, map[string]any{"items": items, "combos": combos}, err)
}

func (s *Service) getItems(w http.ResponseWriter, r *http.Request) {
	items, err := s.list(r.Context())
	respond(w, http.StatusOK, map[string]any{"items": items}, err)
}

func (s *Service) postItem(w http.ResponseWriter, r *http.Request) {
	if in, ok := readForm[itemInput](w, r); ok {
		item, err := s.create(r.Context(), in)
		respond(w, http.StatusCreated, item, err)
	}
}

func (s *Service) putItem(w http.ResponseWriter, r *http.Request) {
	if in, ok := readForm[itemInput](w, r); ok {
		item, err := s.update(r.Context(), httpx.PathID(r), in)
		respond(w, http.StatusOK, item, err)
	}
}

func (s *Service) patchAvailability(w http.ResponseWriter, r *http.Request) {
	// A pointer tells a missing value from false.
	var in struct {
		IsAvailable *bool `json:"is_available"`
	}
	if !httpx.ReadJSON(w, r, &in) {
		return
	}
	if in.IsAvailable == nil {
		httpx.Invalid(w, map[string]string{"is_available": "Availability is required."})
		return
	}
	item, err := s.setAvailable(r.Context(), httpx.PathID(r), *in.IsAvailable)
	respond(w, http.StatusOK, item, err)
}

func (s *Service) deleteItem(w http.ResponseWriter, r *http.Request) {
	respond(w, http.StatusNoContent, nil, s.remove(r.Context(), httpx.PathID(r)))
}

func readForm[T any, P interface {
	*T
	validate() map[string]string
}](w http.ResponseWriter, r *http.Request) (in T, ok bool) {
	if !httpx.ReadJSON(w, r, &in) {
		return in, false
	}
	if fields := P(&in).validate(); len(fields) > 0 {
		httpx.Invalid(w, fields)
		return in, false
	}
	return in, true
}

func respond(w http.ResponseWriter, status int, body any, err error) {
	switch {
	case err != nil:
		writeError(w, err)
	case status == http.StatusNoContent:
		w.WriteHeader(status)
	default:
		httpx.WriteJSON(w, status, body)
	}
}

func writeError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errNotFound):
		httpx.WriteError(w, http.StatusNotFound, "not_found", "This no longer exists.", nil)
	case errors.Is(err, errInCombo):
		httpx.WriteError(w, http.StatusConflict, "in_combo",
			"This item is part of a combo. Take it out of the combo first.", nil)
	case errors.Is(err, errNoItem):
		httpx.Invalid(w, map[string]string{"items": "One of these items is no longer on the menu."})
	default:
		httpx.InternalError(w, "menu", err)
	}
}
