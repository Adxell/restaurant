package server

import (
	"context"
	"io/fs"
	"log/slog"
	"net/http"
	"time"

	"restaurant/internal/auth"
	"restaurant/internal/httpx"
	"restaurant/internal/menu"
	"restaurant/internal/orders"
	"restaurant/internal/promotions"
)

type Pinger interface {
	Ping(ctx context.Context) error
}

func New(db Pinger, accounts *auth.Service, dishes *menu.Service, promos *promotions.Service, sales *orders.Service, photos, videos fs.FS) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", health(db))
	mux.HandleFunc("GET /api/v1/images/{file}", media(photos, photoTypes))
	mux.HandleFunc("GET /api/v1/videos/{file}", media(videos, videoTypes))
	mux.HandleFunc("/", notFound)
	accounts.Routes(mux)
	dishes.Routes(mux)

	// Every /admin/ endpoint is registered on this mux, so none can miss the
	// role check.
	admin := http.NewServeMux()
	admin.HandleFunc("/", notFound)
	dishes.AdminRoutes(admin)
	promos.AdminRoutes(admin)
	sales.AdminRoutes(admin)
	mux.Handle("/api/v1/admin/", accounts.RequireRole(auth.RoleAdmin, admin))

	customer := http.NewServeMux()
	customer.HandleFunc("/", notFound)
	sales.Routes(customer)
	mux.Handle("/api/v1/orders", accounts.RequireRole(auth.RoleCustomer, customer))
	mux.Handle("/api/v1/orders/", accounts.RequireRole(auth.RoleCustomer, customer))

	csrf := http.NewCrossOriginProtection()
	csrf.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		httpx.WriteError(w, http.StatusForbidden, "cross_origin", "Request blocked.", nil)
	}))
	return httpx.LogAndRecover(csrf.Handler(mux))
}

func notFound(w http.ResponseWriter, _ *http.Request) {
	httpx.WriteError(w, http.StatusNotFound, "not_found", "Not found.", nil)
}

func health(db Pinger) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := db.Ping(ctx); err != nil {
			slog.Error("health check", "error", err)
			httpx.WriteJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "unavailable"})
			return
		}
		httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	}
}
