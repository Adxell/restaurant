package orders

import (
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"restaurant/internal/auth"
	"restaurant/internal/httpx"
	"restaurant/internal/validate"
)

// Routes adds the customer endpoints. mux must already require a customer.
func (s *Service) Routes(mux *http.ServeMux) {
	const path = "/api/v1/orders"
	mux.HandleFunc("POST "+path+"/quote", s.postQuote)
	mux.HandleFunc("POST "+path, s.postOrder)
	mux.HandleFunc("GET "+path, func(w http.ResponseWriter, r *http.Request) {
		s.list(w, r, filter{userID: auth.CurrentUser(r.Context()).ID})
	})
	mux.HandleFunc("GET "+path+"/{id}", func(w http.ResponseWriter, r *http.Request) {
		o, err := s.get(r.Context(), httpx.PathID(r), auth.CurrentUser(r.Context()).ID)
		respond(w, http.StatusOK, o, err)
	})
	mux.HandleFunc("POST "+path+"/{id}/cancel", func(w http.ResponseWriter, r *http.Request) {
		o, err := s.apply(r.Context(), cancel, httpx.PathID(r), auth.CurrentUser(r.Context()).ID, "")
		respond(w, http.StatusOK, o, err)
	})
}

// AdminRoutes adds the admin endpoints. mux must already require an admin.
func (s *Service) AdminRoutes(mux *http.ServeMux) {
	const path = "/api/v1/admin/orders"
	mux.HandleFunc("GET "+path, s.adminList)
	mux.HandleFunc("GET "+path+"/{id}", func(w http.ResponseWriter, r *http.Request) {
		o, err := s.get(r.Context(), httpx.PathID(r), 0)
		respond(w, http.StatusOK, o, err)
	})
	mux.HandleFunc("POST "+path+"/{id}/reject", s.postReject)
	for action, c := range map[string]change{"accept": accept, "prepare": prepare, "complete": complete} {
		mux.HandleFunc("POST "+path+"/{id}/"+action, func(w http.ResponseWriter, r *http.Request) {
			o, err := s.apply(r.Context(), c, httpx.PathID(r), 0, "")
			respond(w, http.StatusOK, o, err)
		})
	}
}

func (s *Service) postQuote(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Lines []lineInput `json:"lines"`
	}
	if !httpx.ReadJSON(w, r, &in) {
		return
	}
	if msg := validateLines(in.Lines); msg != "" {
		invalid(w, msg, nil)
		return
	}
	q, err := price(r.Context(), s.db, in.Lines, "")
	if err != nil {
		httpx.InternalError(w, "quote", err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, q)
}

func (s *Service) postOrder(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Lines              []lineInput `json:"lines"`
		ExpectedTotalCents *int64      `json:"expected_total_cents"`
		RequestKey         string      `json:"request_key"`
	}
	if !httpx.ReadJSON(w, r, &in) {
		return
	}
	if msg := validateLines(in.Lines); msg != "" {
		invalid(w, msg, nil)
		return
	}
	if in.ExpectedTotalCents == nil {
		invalid(w, "The expected total is required.", nil)
		return
	}
	if len(in.RequestKey) > maxKey {
		invalid(w, "The request key is too long.", nil)
		return
	}
	o, err := s.place(r.Context(), auth.CurrentUser(r.Context()).ID, in.Lines, *in.ExpectedTotalCents, in.RequestKey)
	respond(w, http.StatusCreated, o, err)
}

func (s *Service) adminList(w http.ResponseWriter, r *http.Request) {
	f := filter{statuses: r.URL.Query()["status"]}
	for _, status := range f.statuses {
		if !slices.Contains(statuses, status) {
			invalid(w, "Unknown order status.", nil)
			return
		}
	}
	switch r.URL.Query().Get("sort") {
	case "":
	case "oldest":
		f.oldestFirst = true
	default:
		invalid(w, "Unknown sort order.", nil)
		return
	}
	s.list(w, r, f)
}

func (s *Service) list(w http.ResponseWriter, r *http.Request, f filter) {
	if v := r.URL.Query().Get("cursor"); v != "" {
		cursor, err := strconv.ParseInt(v, 10, 64)
		if err != nil || cursor <= 0 {
			invalid(w, "Unknown page.", nil)
			return
		}
		f.cursor = cursor
	}
	found, more, err := s.find(r.Context(), f)
	if err != nil {
		httpx.InternalError(w, "list orders", err)
		return
	}
	var next *int64
	if more {
		next = &found[len(found)-1].ID
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"orders": found, "next_cursor": next})
}

func (s *Service) postReject(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Reason string `json:"reason"`
	}
	if !httpx.ReadJSON(w, r, &in) {
		return
	}
	in.Reason = strings.TrimSpace(in.Reason)
	msg := validate.Text(in.Reason, "Reason", 500)
	if validate.IsBlank(in.Reason) {
		msg = "Reason is required."
	}
	if msg != "" {
		invalid(w, "Please check the form.", map[string]string{"reason": msg})
		return
	}
	o, err := s.apply(r.Context(), reject, httpx.PathID(r), 0, in.Reason)
	respond(w, http.StatusOK, o, err)
}

func invalid(w http.ResponseWriter, message string, fields map[string]string) {
	httpx.WriteError(w, http.StatusUnprocessableEntity, "validation", message, fields)
}

func respond(w http.ResponseWriter, status int, o Order, err error) {
	var unavailable *unavailableError
	var wrongStatus *statusError
	switch {
	case err == nil:
		httpx.WriteJSON(w, status, o)
	case errors.Is(err, errNotFound):
		httpx.WriteError(w, http.StatusNotFound, "not_found", "Order not found.", nil)
	case errors.Is(err, errTotalChanged):
		httpx.WriteError(w, http.StatusConflict, "total_changed",
			"Prices have changed. Please check the new total and order again.", nil)
	case errors.As(err, &unavailable):
		httpx.WriteError(w, http.StatusConflict, "unavailable",
			"No longer available: "+strings.Join(unavailable.names, ", ")+". Remove it to place your order.", nil)
	case errors.As(err, &wrongStatus):
		httpx.WriteError(w, http.StatusConflict, "wrong_status",
			"This order is already "+wrongStatus.status+", so it can't be changed that way.", nil)
	default:
		httpx.InternalError(w, "order", err)
	}
}
