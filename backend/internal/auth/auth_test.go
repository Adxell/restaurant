package auth

import (
	"context"
	"strings"
	"testing"
	"time"
)

func day(s string) time.Time {
	d, err := time.Parse(time.DateOnly, s)
	if err != nil {
		panic(err)
	}
	return d
}

func TestAgeOn(t *testing.T) {
	tests := []struct {
		name, birth, today string
		want               int
	}{
		{"day before 18th birthday", "2008-06-15", "2026-06-14", 17},
		{"18th birthday", "2008-06-15", "2026-06-15", 18},
		{"day after", "2008-06-15", "2026-06-16", 18},
		{"earlier month, later day", "2008-06-15", "2026-05-30", 17},
		{"later month, earlier day", "2008-06-15", "2026-07-01", 18},
		{"leap day, 28 February", "2008-02-29", "2026-02-28", 17},
		{"leap day, 1 March", "2008-02-29", "2026-03-01", 18},
		{"leap day in a leap year", "2008-02-29", "2028-02-29", 20},
		{"new year", "2007-12-31", "2026-01-01", 18},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := ageOn(day(tt.birth), day(tt.today)); got != tt.want {
				t.Fatalf("got %d, want %d", got, tt.want)
			}
		})
	}
}

func TestValidate(t *testing.T) {
	tests := []struct {
		name  string
		edit  func(*NewUser)
		field string
	}{
		{"valid", func(*NewUser) {}, ""},
		{"accents and one-letter names", func(u *NewUser) { u.FirstName, u.LastName = "Íñigo", "O" }, ""},
		{"exactly 18", func(u *NewUser) { u.DateOfBirth = "2008-06-15" }, ""},
		{"one day under 18", func(u *NewUser) { u.DateOfBirth = "2008-06-16" }, "date_of_birth"},
		{"born in the future", func(u *NewUser) { u.DateOfBirth = "2030-01-01" }, "date_of_birth"},
		{"born before 1900", func(u *NewUser) { u.DateOfBirth = "1899-12-31" }, "date_of_birth"},
		{"date that does not exist", func(u *NewUser) { u.DateOfBirth = "1990-02-30" }, "date_of_birth"},
		{"date in another format", func(u *NewUser) { u.DateOfBirth = "15/06/1990" }, "date_of_birth"},
		{"no date", func(u *NewUser) { u.DateOfBirth = "" }, "date_of_birth"},
		{"spaces as name", func(u *NewUser) { u.FirstName = "  \t " }, "first_name"},
		{"invisible characters as name", func(u *NewUser) { u.FirstName = "\u200b\u00a0" }, "first_name"},
		{"null byte in name", func(u *NewUser) { u.FirstName = "A\x00na" }, "first_name"},
		{"long last name", func(u *NewUser) { u.LastName = strings.Repeat("ñ", 101) }, "last_name"},
		{"blank last name", func(u *NewUser) { u.LastName = "" }, "last_name"},
		{"blank email", func(u *NewUser) { u.Email = " " }, "email"},
		{"email without domain", func(u *NewUser) { u.Email = "ana@" }, "email"},
		{"email without dot", func(u *NewUser) { u.Email = "ana@localhost" }, "email"},
		{"email with display name", func(u *NewUser) { u.Email = "Ana <ana@example.com>" }, "email"},
		{"short password", func(u *NewUser) { u.Password = "1234567" }, "password"},
		{"password of spaces", func(u *NewUser) { u.Password = "          " }, "password"},
		{"long password", func(u *NewUser) { u.Password = strings.Repeat("x", 129) }, "password"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			u := NewUser{FirstName: "Ana", LastName: "Díaz", Email: "ana@example.com",
				Password: "correct horse", DateOfBirth: "1990-01-01"}
			tt.edit(&u)
			_, fields := u.validate(day("2026-06-15"))
			if tt.field == "" {
				if len(fields) != 0 {
					t.Fatalf("unexpected errors: %v", fields)
				}
				return
			}
			if len(fields) != 1 || fields[tt.field] == "" {
				t.Fatalf("want an error on %s, got %v", tt.field, fields)
			}
		})
	}
}

func TestPasswordHash(t *testing.T) {
	ctx := context.Background()
	a, err := hashPassword(ctx, "correct horse")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := hashPassword(ctx, "correct horse")
	if a == b {
		t.Fatal("two hashes of one password are equal: no random salt")
	}
	if strings.Contains(a, "correct") {
		t.Fatal("hash contains the password")
	}
	if ok, err := checkPassword(ctx, "correct horse", a); !ok || err != nil {
		t.Fatalf("right password refused: %v", err)
	}
	if ok, err := checkPassword(ctx, "Correct horse", a); ok || err != nil {
		t.Fatalf("wrong password: ok=%v err=%v", ok, err)
	}
	if _, err := checkPassword(ctx, "x", "plaintext"); err == nil {
		t.Fatal("expected an error for a malformed hash")
	}
	if ok, err := checkPassword(ctx, "x", dummyHash); ok || err != nil {
		t.Fatalf("dummy hash: ok=%v err=%v", ok, err)
	}
}
