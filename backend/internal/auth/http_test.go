package auth_test

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"restaurant/internal/apptest"
)

const (
	registerBody = `{"first_name":" Ana ","last_name":"Diaz","email":"Ana@Example.com","password":"correct horse","date_of_birth":"1990-01-01"}`
	loginBody    = `{"email":"ana@example.com","password":"correct horse"}`
)

func TestRegisterLoginLogout(t *testing.T) {
	a := apptest.New(t)
	w := a.Do("POST", "/api/v1/auth/register", registerBody, nil)
	a.Want(w, 201, `"first_name":"Ana"`)
	a.Want(w, 201, `"role":"customer"`)
	if strings.Contains(w.Body.String(), "argon2") {
		t.Fatal("password hash returned")
	}
	first := a.Session(w)
	if !first.HttpOnly || !first.Secure || first.SameSite != http.SameSiteLaxMode || first.Path != "/" {
		t.Fatalf("unsafe cookie: %+v", first)
	}
	a.Want(a.Do("GET", "/api/v1/auth/me", "", first), 200, `"email":"Ana@Example.com"`)

	second := a.Session(a.Do("POST", "/api/v1/auth/login", loginBody, first))
	if second.Value == first.Value {
		t.Fatal("session token reused")
	}
	a.Want(a.Do("GET", "/api/v1/auth/me", "", first), 401, "unauthenticated")
	a.Want(a.Do("GET", "/api/v1/auth/me", "", second), 200, "Ana")

	var plain int
	if err := a.DB.QueryRow(context.Background(), `SELECT count(*) FROM sessions
		WHERE token_hash = convert_to($1, 'UTF8')`, second.Value).Scan(&plain); err != nil || plain != 0 {
		t.Fatalf("token stored unhashed: %d %v", plain, err)
	}

	w = a.Do("POST", "/api/v1/auth/logout", "", second)
	a.Want(w, 204, "")
	if a.Session(w).MaxAge >= 0 {
		t.Fatal("cookie not cleared")
	}
	a.Want(a.Do("GET", "/api/v1/auth/me", "", second), 401, "unauthenticated")
	a.Want(a.Do("POST", "/api/v1/auth/logout", "", second), 204, "")
}

func TestRegisterRefusals(t *testing.T) {
	a := apptest.New(t)
	const path = "/api/v1/auth/register"
	a.Want(a.Do("POST", path, registerBody, nil), 201, "")
	a.Want(a.Do("POST", path, strings.Replace(registerBody, "Ana@Example.com", "ANA@example.COM", 1), nil), 409, `"email":`)

	other := strings.Replace(registerBody, "Ana@Example.com", "b@example.com", 1)
	tomorrow := time.Now().UTC().AddDate(-18, 0, 1).Format(time.DateOnly)
	a.Want(a.Do("POST", path, strings.Replace(other, "1990-01-01", tomorrow, 1), nil), 422, "at least 18")
	a.Want(a.Do("POST", path, strings.Replace(other, " Ana ", "   ", 1), nil), 422, `"first_name":`)
	a.Want(a.Do("POST", path, strings.Replace(other, "{", `{"role":"admin",`, 1), nil), 400, "bad_json")
	a.Want(a.Do("POST", path, other+other, nil), 400, "bad_json")
	a.Want(a.Do("POST", path, `{"email":"`+strings.Repeat("x", 70<<10)+`"}`, nil), 413, "too_large")
	a.Want(a.Do("POST", path, other, nil, func(r *http.Request) {
		r.Header.Set("Content-Type", "text/plain")
	}), 415, "")

	var n int
	if err := a.DB.QueryRow(context.Background(), `SELECT count(*) FROM users`).Scan(&n); err != nil || n != 1 {
		t.Fatalf("want 1 user, got %d (%v)", n, err)
	}
}

func TestLoginRefusals(t *testing.T) {
	a := apptest.New(t)
	a.Want(a.Do("POST", "/api/v1/auth/register", registerBody, nil), 201, "")
	const path = "/api/v1/auth/login"
	wrong := a.Do("POST", path, `{"email":"ana@example.com","password":"wrong password"}`, nil)
	a.Want(wrong, 401, "bad_login")
	unknown := a.Do("POST", path, `{"email":"nobody@example.com","password":"wrong password"}`, nil)
	if unknown.Code != wrong.Code || unknown.Body.String() != wrong.Body.String() {
		t.Fatal("the response reveals whether the email exists")
	}
	a.Want(a.Do("POST", path, `{"email":"a\u0000@example.com","password":"x"}`, nil), 401, "bad_login")
	a.Want(a.Do("POST", path, `{"email":" ","password":""}`, nil), 422, `"password":`)
}

func TestExpiredSession(t *testing.T) {
	a := apptest.New(t)
	c := a.Session(a.Do("POST", "/api/v1/auth/register", registerBody, nil))
	if _, err := a.DB.Exec(context.Background(), `UPDATE sessions SET expires_at = now() - interval '1 second'`); err != nil {
		t.Fatal(err)
	}
	a.Want(a.Do("GET", "/api/v1/auth/me", "", c), 401, "unauthenticated")
}

func TestAdminRoutesNeedAdmin(t *testing.T) {
	a := apptest.New(t)
	customer := a.Session(a.Do("POST", "/api/v1/auth/register", registerBody, nil))
	admin := a.Admin()

	for _, method := range []string{"GET", "POST", "PUT", "PATCH", "DELETE"} {
		const path = "/api/v1/admin/anything"
		a.Want(a.Do(method, path, "", nil), 401, "unauthenticated")
		a.Want(a.Do(method, path, "", customer), 403, "forbidden")
		a.Want(a.Do(method, path, "", admin), 404, "not_found")
	}
	if _, err := a.DB.Exec(context.Background(), `UPDATE users SET role = 'customer' WHERE email = 'admin@example.com'`); err != nil {
		t.Fatal(err)
	}
	a.Want(a.Do("GET", "/api/v1/admin/anything", "", admin), 403, "forbidden")
}

func TestCrossSiteRequestsBlocked(t *testing.T) {
	a := apptest.New(t)
	c := a.Session(a.Do("POST", "/api/v1/auth/register", registerBody, nil))
	header := func(k, v string) func(*http.Request) { return func(r *http.Request) { r.Header.Set(k, v) } }
	a.Want(a.Do("POST", "/api/v1/auth/logout", "", c, header("Sec-Fetch-Site", "cross-site")), 403, "cross_origin")
	a.Want(a.Do("POST", "/api/v1/auth/logout", "", c, header("Origin", "https://evil.example")), 403, "cross_origin")
	a.Want(a.Do("GET", "/api/v1/auth/me", "", c), 200, "Ana")
	a.Want(a.Do("POST", "/api/v1/auth/logout", "", c, header("Sec-Fetch-Site", "same-origin")), 204, "")
}

func TestErrorsAreJSON(t *testing.T) {
	a := apptest.New(t)
	var body struct {
		Error struct{ Code, Message string }
	}
	w := a.Do("GET", "/api/v1/auth/me", "", nil)
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || body.Error.Code == "" || body.Error.Message == "" {
		t.Fatalf("%v: %s", err, w.Body)
	}
}
