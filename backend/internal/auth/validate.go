package auth

import (
	"net/mail"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"restaurant/internal/validate"
)

const minAge = 18

type NewUser struct {
	FirstName   string `json:"first_name"`
	LastName    string `json:"last_name"`
	Email       string `json:"email"`
	Password    string `json:"password"`
	DateOfBirth string `json:"date_of_birth"`
}

// ageOn returns the age in full years on the given day. Someone born on
// 29 February has their birthday on 1 March in other years.
func ageOn(birth, today time.Time) int {
	by, bm, bd := birth.Date()
	ty, tm, td := today.Date()
	age := ty - by
	if tm < bm || (tm == bm && td < bd) {
		age--
	}
	return age
}

func (u *NewUser) validate(today time.Time) (birth time.Time, fields map[string]string) {
	fields = map[string]string{}
	u.FirstName = strings.TrimSpace(u.FirstName)
	u.LastName = strings.TrimSpace(u.LastName)
	u.Email = strings.TrimSpace(u.Email)

	name := func(field, value, label string) {
		if msg := validate.Name(value, label); msg != "" {
			fields[field] = msg
		}
	}
	name("first_name", u.FirstName, "Name")
	name("last_name", u.LastName, "Last name")

	if validate.IsBlank(u.Email) {
		fields["email"] = "Email is required."
	} else if !validEmail(u.Email) {
		fields["email"] = "Enter a valid email address."
	}

	switch n := utf8.RuneCountInString(u.Password); {
	case validate.IsBlank(u.Password):
		fields["password"] = "Password is required."
	case n < 8:
		fields["password"] = "Password must be at least 8 characters."
	case n > 128:
		fields["password"] = "Password must be 128 characters or fewer."
	}

	if validate.IsBlank(u.DateOfBirth) {
		fields["date_of_birth"] = "Date of birth is required."
		return birth, fields
	}
	birth, err := time.Parse(time.DateOnly, u.DateOfBirth)
	switch {
	case err != nil || birth.Year() < 1900 || ageOn(birth, today) < 0:
		fields["date_of_birth"] = "Enter a valid date of birth."
	case ageOn(birth, today) < minAge:
		fields["date_of_birth"] = "You must be at least 18 years old."
	}
	return birth, fields
}

func validEmail(s string) bool {
	if len(s) > 254 || strings.ContainsFunc(s, func(r rune) bool { return unicode.IsSpace(r) || unicode.IsControl(r) }) {
		return false
	}
	addr, err := mail.ParseAddress(s)
	if err != nil || addr.Address != s {
		return false
	}
	domain := s[strings.LastIndex(s, "@")+1:]
	return strings.Contains(domain, ".")
}
