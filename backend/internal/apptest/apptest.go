package apptest

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"restaurant/internal/auth"
	"restaurant/internal/menu"
	"restaurant/internal/orders"
	"restaurant/internal/promotions"
	"restaurant/internal/server"
	"restaurant/internal/testdb"
)

type App struct {
	t        *testing.T
	DB       *pgxpool.Pool
	Accounts *auth.Service
	handler  http.Handler
}

func New(t *testing.T) *App {
	t.Helper()
	t.Parallel()
	db := testdb.NewMigrated(t)
	accounts := auth.New(db, time.UTC, true)
	// Not UTC, so tests notice when a time zone is ignored.
	loc := time.FixedZone("UTC-5", -5*60*60)
	return &App{t, db, accounts, server.New(db, accounts, menu.New(db), promotions.New(db, loc), orders.New(db), fstest.MapFS{}, fstest.MapFS{})}
}

func (a *App) Do(method, path, body string, session *http.Cookie, edits ...func(*http.Request)) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	if session != nil {
		r.AddCookie(session)
	}
	for _, edit := range edits {
		edit(r)
	}
	w := httptest.NewRecorder()
	a.handler.ServeHTTP(w, r)
	return w
}

func (a *App) Want(w *httptest.ResponseRecorder, status int, body string) {
	a.t.Helper()
	if w.Code != status || !strings.Contains(w.Body.String(), body) {
		a.t.Fatalf("want %d containing %q, got %d %s", status, body, w.Code, w.Body)
	}
}

func (a *App) Session(w *httptest.ResponseRecorder) *http.Cookie {
	a.t.Helper()
	for _, c := range w.Result().Cookies() {
		if c.Name == "session" {
			return c
		}
	}
	a.t.Fatalf("no session cookie: %d %s", w.Code, w.Body)
	return nil
}

func (a *App) Admin() *http.Cookie {
	a.t.Helper()
	return a.user("admin@example.com", auth.RoleAdmin)
}

func (a *App) Customer(email string) *http.Cookie {
	a.t.Helper()
	return a.user(email, auth.RoleCustomer)
}

func (a *App) user(email, role string) *http.Cookie {
	a.t.Helper()
	const password = "test password"
	_, err := a.Accounts.CreateUser(context.Background(), auth.NewUser{FirstName: "Test", LastName: "User",
		Email: email, Password: password, DateOfBirth: "1980-01-01"}, role)
	if err != nil {
		a.t.Fatal(err)
	}
	return a.Session(a.Do("POST", "/api/v1/auth/login", `{"email":"`+email+`","password":"`+password+`"}`, nil))
}
