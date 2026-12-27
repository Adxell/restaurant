package promotions

import (
	"errors"
	"net/http"

	"restaurant/internal/httpx"
)

// AdminRoutes adds the admin endpoints. mux must already require an admin.
func (s *Service) AdminRoutes(mux *http.ServeMux) {
	const path = "/api/v1/admin/promotions"
	mux.HandleFunc("GET "+path, func(w http.ResponseWriter, r *http.Request) {
		found, err := s.find(r.Context(), 0)
		respond(w, http.StatusOK, map[string]any{"promotions": found, "time_zone": s.loc.String()}, err)
	})
	mux.HandleFunc("POST "+path, s.putPromotion)
	mux.HandleFunc("PUT "+path+"/{id}", s.putPromotion)
	mux.HandleFunc("DELETE "+path+"/{id}", func(w http.ResponseWriter, r *http.Request) {
		respond(w, http.StatusNoContent, nil, s.remove(r.Context(), httpx.PathID(r)))
	})

	const groups = "/api/v1/admin/promotion-groups"
	mux.HandleFunc("GET "+groups, func(w http.ResponseWriter, r *http.Request) {
		found, err := s.groups(r.Context())
		respond(w, http.StatusOK, map[string]any{"groups": found}, err)
	})
	mux.HandleFunc("POST "+groups, s.putGroup)
	mux.HandleFunc("PUT "+groups+"/{id}", s.putGroup)
	mux.HandleFunc("DELETE "+groups+"/{id}", func(w http.ResponseWriter, r *http.Request) {
		respond(w, http.StatusNoContent, nil, s.removeGroup(r.Context(), httpx.PathID(r)))
	})
}

func saveTarget(w http.ResponseWriter, r *http.Request) (id int64, status int, ok bool) {
	if r.Method == http.MethodPost {
		return 0, http.StatusCreated, true
	}
	if id = httpx.PathID(r); id == 0 {
		respond(w, 0, nil, errNotFound)
		return 0, 0, false
	}
	return id, http.StatusOK, true
}

func (s *Service) putPromotion(w http.ResponseWriter, r *http.Request) {
	id, status, ok := saveTarget(w, r)
	var in promotionInput
	if !ok || !httpx.ReadJSON(w, r, &in) {
		return
	}
	if fields := in.validate(s.loc); len(fields) > 0 {
		httpx.Invalid(w, fields)
		return
	}
	p, err := s.save(r.Context(), id, in)
	respond(w, status, p, err)
}

func (s *Service) putGroup(w http.ResponseWriter, r *http.Request) {
	id, status, ok := saveTarget(w, r)
	var in groupInput
	if !ok || !httpx.ReadJSON(w, r, &in) {
		return
	}
	if fields := in.validate(); len(fields) > 0 {
		httpx.Invalid(w, fields)
		return
	}
	g, err := s.saveGroup(r.Context(), id, in)
	respond(w, status, g, err)
}

func respond(w http.ResponseWriter, status int, body any, err error) {
	switch {
	case err == nil && status == http.StatusNoContent:
		w.WriteHeader(status)
	case err == nil:
		httpx.WriteJSON(w, status, body)
	case errors.Is(err, errNotFound):
		httpx.WriteError(w, http.StatusNotFound, "not_found", "This no longer exists.", nil)
	case errors.Is(err, errNameTaken):
		httpx.WriteError(w, http.StatusConflict, "name_taken", "Please check the form.",
			map[string]string{"name": "Another group already has this name."})
	case errors.Is(err, errNoGroup):
		httpx.Invalid(w, map[string]string{"group_id": "This group no longer exists."})
	case errors.Is(err, errNoItem):
		httpx.Invalid(w, map[string]string{"item_ids": "One of these items is no longer on the menu."})
	default:
		httpx.InternalError(w, "promotions", err)
	}
}
