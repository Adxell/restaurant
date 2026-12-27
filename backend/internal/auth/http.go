package auth

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"restaurant/internal/httpx"
	"restaurant/internal/validate"
)

const cookieName = "session"

func (s *Service) Routes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/v1/auth/register", s.register)
	mux.HandleFunc("POST /api/v1/auth/login", s.login)
	mux.HandleFunc("POST /api/v1/auth/logout", s.logout)
	mux.Handle("GET /api/v1/auth/me", s.RequireUser(http.HandlerFunc(me)))
}

func (s *Service) register(w http.ResponseWriter, r *http.Request) {
	var in NewUser
	if !httpx.ReadJSON(w, r, &in) {
		return
	}
	u, err := s.CreateUser(r.Context(), in, RoleCustomer)
	var invalid *ValidationError
	switch {
	case errors.As(err, &invalid):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "validation", "Please check the form.", invalid.Fields)
	case errors.Is(err, ErrEmailTaken):
		httpx.WriteError(w, http.StatusConflict, "email_taken", "Please check the form.",
			map[string]string{"email": "An account with this email already exists."})
	case err != nil:
		httpx.InternalError(w, "register", err)
	default:
		s.respondWithSession(w, r, http.StatusCreated, u)
	}
}

func (s *Service) login(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if !httpx.ReadJSON(w, r, &in) {
		return
	}
	in.Email = strings.TrimSpace(in.Email)
	fields := map[string]string{}
	if validate.IsBlank(in.Email) {
		fields["email"] = "Email is required."
	}
	if validate.IsBlank(in.Password) {
		fields["password"] = "Password is required."
	}
	if len(fields) > 0 {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "validation", "Please check the form.", fields)
		return
	}
	var u User
	err := ErrBadLogin
	if validEmail(in.Email) {
		u, err = s.checkLogin(r.Context(), in.Email, in.Password)
	}
	switch {
	case errors.Is(err, ErrBadLogin):
		httpx.WriteError(w, http.StatusUnauthorized, "bad_login", "Wrong email or password.", nil)
	case err != nil:
		httpx.InternalError(w, "login", err)
	default:
		s.respondWithSession(w, r, http.StatusOK, u)
	}
}

func (s *Service) respondWithSession(w http.ResponseWriter, r *http.Request, status int, u User) {
	if c, err := r.Cookie(cookieName); err == nil {
		if err := s.endSession(r.Context(), c.Value); err != nil {
			httpx.InternalError(w, "end old session", err)
			return
		}
	}
	token, expires, err := s.startSession(r.Context(), u.ID)
	if err != nil {
		httpx.InternalError(w, "start session", err)
		return
	}
	s.setCookie(w, token, expires, int(sessionLength.Seconds()))
	httpx.WriteJSON(w, status, u)
}

func (s *Service) logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(cookieName); err == nil {
		if err := s.endSession(r.Context(), c.Value); err != nil {
			httpx.InternalError(w, "logout", err)
			return
		}
	}
	s.setCookie(w, "", time.Unix(0, 0), -1)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Service) setCookie(w http.ResponseWriter, value string, expires time.Time, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name: cookieName, Value: value, Path: "/", Expires: expires, MaxAge: maxAge,
		HttpOnly: true, Secure: s.secureCookies, SameSite: http.SameSiteLaxMode,
	})
}

func me(w http.ResponseWriter, r *http.Request) {
	httpx.WriteJSON(w, http.StatusOK, CurrentUser(r.Context()))
}

type userKey struct{}

// CurrentUser returns the logged-in user. Only call it behind RequireUser or
// RequireRole.
func CurrentUser(ctx context.Context) User { return ctx.Value(userKey{}).(User) }

func (s *Service) RequireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		err := errNoSession
		var u User
		if c, cookieErr := r.Cookie(cookieName); cookieErr == nil {
			u, err = s.sessionUser(r.Context(), c.Value)
		}
		switch {
		case errors.Is(err, errNoSession):
			httpx.WriteError(w, http.StatusUnauthorized, "unauthenticated", "Please log in.", nil)
		case err != nil:
			httpx.InternalError(w, "load session", err)
		default:
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userKey{}, u)))
		}
	})
}

func (s *Service) RequireRole(role string, next http.Handler) http.Handler {
	return s.RequireUser(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if CurrentUser(r.Context()).Role != role {
			httpx.WriteError(w, http.StatusForbidden, "forbidden", "You don't have access to this.", nil)
			return
		}
		next.ServeHTTP(w, r)
	}))
}
