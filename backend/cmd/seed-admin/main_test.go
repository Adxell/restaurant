package main

import (
	"context"
	"strings"
	"testing"
	"time"

	"restaurant/internal/auth"
	"restaurant/internal/testdb"
)

func TestSeed(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	accounts := auth.New(testdb.NewMigrated(t), time.UTC, true)
	in := auth.NewUser{FirstName: "Eva", LastName: "Ruiz", Email: "eva@example.com",
		Password: "admin password", DateOfBirth: "1980-01-01"}

	if msg, err := seed(ctx, accounts, in); err != nil || !strings.HasPrefix(msg, "Created") {
		t.Fatalf("%q %v", msg, err)
	}
	u, found, err := accounts.FindByEmail(ctx, "EVA@example.com")
	if err != nil || !found || u.Role != auth.RoleAdmin {
		t.Fatalf("%+v %v %v", u, found, err)
	}
	if msg, err := seed(ctx, accounts, in); err != nil || !strings.Contains(msg, "already exists") {
		t.Fatalf("second run: %q %v", msg, err)
	}

	young := in
	young.Email, young.DateOfBirth = "young@example.com", time.Now().AddDate(-17, 0, 0).Format(time.DateOnly)
	if _, err := seed(ctx, accounts, young); err == nil || !strings.Contains(err.Error(), "ADMIN_DATE_OF_BIRTH") {
		t.Fatalf("underage admin: %v", err)
	}
	if _, err := seed(ctx, accounts, auth.NewUser{}); err == nil || !strings.Contains(err.Error(), "ADMIN_PASSWORD") {
		t.Fatalf("empty settings: %v", err)
	}
}

func TestSeedNeverPromotesACustomer(t *testing.T) {
	t.Parallel()
	ctx := context.Background()
	accounts := auth.New(testdb.NewMigrated(t), time.UTC, true)
	in := auth.NewUser{FirstName: "Eva", LastName: "Ruiz", Email: "eva@example.com",
		Password: "customer pass", DateOfBirth: "1980-01-01"}
	if _, err := accounts.CreateUser(ctx, in, auth.RoleCustomer); err != nil {
		t.Fatal(err)
	}
	if _, err := seed(ctx, accounts, in); err == nil {
		t.Fatal("expected an error")
	}
	if u, _, _ := accounts.FindByEmail(ctx, in.Email); u.Role != auth.RoleCustomer {
		t.Fatalf("role changed to %s", u.Role)
	}
}
