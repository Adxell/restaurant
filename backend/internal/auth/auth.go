package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	RoleCustomer = "customer"
	RoleAdmin    = "admin"

	sessionLength = 7 * 24 * time.Hour
)

var (
	ErrEmailTaken = errors.New("email already registered")
	ErrBadLogin   = errors.New("wrong email or password")
	errNoSession  = errors.New("no valid session")
)

type ValidationError struct{ Fields map[string]string }

func (e *ValidationError) Error() string { return fmt.Sprintf("invalid input: %v", e.Fields) }

type User struct {
	ID        int64  `json:"id"`
	Email     string `json:"email"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Role      string `json:"role"`
}

type Service struct {
	db            *pgxpool.Pool
	loc           *time.Location
	secureCookies bool
	now           func() time.Time
}

func New(db *pgxpool.Pool, loc *time.Location, secureCookies bool) *Service {
	return &Service{db: db, loc: loc, secureCookies: secureCookies, now: time.Now}
}

func (s *Service) CreateUser(ctx context.Context, in NewUser, role string) (User, error) {
	birth, fields := in.validate(s.now().In(s.loc))
	if len(fields) > 0 {
		return User{}, &ValidationError{fields}
	}
	hash, err := hashPassword(ctx, in.Password)
	if err != nil {
		return User{}, err
	}
	u := User{Email: in.Email, FirstName: in.FirstName, LastName: in.LastName, Role: role}
	err = s.db.QueryRow(ctx, `INSERT INTO users (email, password_hash, first_name, last_name, date_of_birth, role)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		u.Email, hash, u.FirstName, u.LastName, birth, role).Scan(&u.ID)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.ConstraintName == "users_email_key" {
		return User{}, ErrEmailTaken
	}
	return u, err
}

func (s *Service) FindByEmail(ctx context.Context, email string) (User, bool, error) {
	u, _, err := s.findWithHash(ctx, email)
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, false, nil
	}
	return u, err == nil, err
}

func (s *Service) findWithHash(ctx context.Context, email string) (u User, hash string, err error) {
	err = s.db.QueryRow(ctx, `SELECT id, email, first_name, last_name, role, password_hash
		FROM users WHERE lower(email) = lower($1)`, email).
		Scan(&u.ID, &u.Email, &u.FirstName, &u.LastName, &u.Role, &hash)
	return u, hash, err
}

// A valid hash of no one's password, checked when the email is unknown so both
// cases take the same time.
const dummyHash = "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"

func (s *Service) checkLogin(ctx context.Context, email, password string) (User, error) {
	u, hash, err := s.findWithHash(ctx, email)
	unknown := errors.Is(err, pgx.ErrNoRows)
	if unknown {
		hash = dummyHash
	} else if err != nil {
		return User{}, err
	}
	ok, err := checkPassword(ctx, password, hash)
	if err != nil {
		return User{}, err
	}
	if unknown || !ok {
		return User{}, ErrBadLogin
	}
	return u, nil
}

// Only a hash of the token is stored, so a leaked database holds no usable
// sessions.
func hashToken(token string) []byte {
	h := sha256.Sum256([]byte(token))
	return h[:]
}

func (s *Service) startSession(ctx context.Context, userID int64) (token string, expires time.Time, err error) {
	now := s.now()
	if _, err := s.db.Exec(ctx, `DELETE FROM sessions WHERE expires_at <= $1`, now); err != nil {
		return "", time.Time{}, err
	}
	token, expires = rand.Text(), now.Add(sessionLength)
	_, err = s.db.Exec(ctx, `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
		hashToken(token), userID, expires)
	return token, expires, err
}

func (s *Service) endSession(ctx context.Context, token string) error {
	_, err := s.db.Exec(ctx, `DELETE FROM sessions WHERE token_hash = $1`, hashToken(token))
	return err
}

func (s *Service) sessionUser(ctx context.Context, token string) (User, error) {
	var u User
	err := s.db.QueryRow(ctx, `SELECT u.id, u.email, u.first_name, u.last_name, u.role
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = $1 AND s.expires_at > $2`, hashToken(token), s.now()).
		Scan(&u.ID, &u.Email, &u.FirstName, &u.LastName, &u.Role)
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, errNoSession
	}
	return u, err
}
