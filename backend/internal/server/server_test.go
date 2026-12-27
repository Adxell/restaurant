package server

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"restaurant/internal/auth"
	"restaurant/internal/httpx"
	"restaurant/internal/menu"
	"restaurant/internal/orders"
	"restaurant/internal/promotions"
)

type fakeDB struct{ err error }

func (f fakeDB) Ping(context.Context) error { return f.err }

func TestRoutes(t *testing.T) {
	tests := []struct {
		name, path string
		dbErr      error
		status     int
		body       string
	}{
		{"healthy", "/healthz", nil, 200, `"status":"ok"`},
		{"database down", "/healthz", errors.New("secret detail"), 503, `"status":"unavailable"`},
		{"unknown path", "/nope", nil, 404, `"code":"not_found"`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			New(fakeDB{tt.dbErr}, auth.New(nil, time.UTC, true), menu.New(nil), promotions.New(nil, time.UTC), orders.New(nil), fstest.MapFS{}, fstest.MapFS{}).ServeHTTP(rec, httptest.NewRequest("GET", tt.path, nil))
			if rec.Code != tt.status || !strings.Contains(rec.Body.String(), tt.body) {
				t.Fatalf("got %d %s", rec.Code, rec.Body)
			}
			if strings.Contains(rec.Body.String(), "secret") {
				t.Fatal("internal error leaked")
			}
		})
	}
}

func TestPanicBecomesJSON500(t *testing.T) {
	h := httpx.LogAndRecover(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic("boom") }))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	if rec.Code != 500 || strings.Contains(rec.Body.String(), "boom") {
		t.Fatalf("got %d %s", rec.Code, rec.Body)
	}
}
