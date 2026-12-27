package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"slices"
	"strings"
	"time"

	"restaurant/internal/auth"
	"restaurant/internal/config"
	"restaurant/internal/database"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	msg, err := run(ctx)
	if err != nil {
		fmt.Fprintln(os.Stderr, "seed-admin:", err)
		os.Exit(1)
	}
	fmt.Println(msg)
}

func run(ctx context.Context) (string, error) {
	cfg, err := config.Load()
	if err != nil {
		return "", err
	}
	pool, err := database.Open(ctx, "")
	if err != nil {
		return "", err
	}
	defer pool.Close()
	if err := database.Migrate(ctx, pool); err != nil {
		return "", err
	}
	return seed(ctx, auth.New(pool, cfg.Location, true), auth.NewUser{
		FirstName:   os.Getenv("ADMIN_FIRST_NAME"),
		LastName:    os.Getenv("ADMIN_LAST_NAME"),
		Email:       os.Getenv("ADMIN_EMAIL"),
		Password:    os.Getenv("ADMIN_PASSWORD"),
		DateOfBirth: os.Getenv("ADMIN_DATE_OF_BIRTH"),
	})
}

func seed(ctx context.Context, accounts *auth.Service, in auth.NewUser) (string, error) {
	u, err := accounts.CreateUser(ctx, in, auth.RoleAdmin)
	var invalid *auth.ValidationError
	switch {
	case errors.As(err, &invalid):
		var problems []string
		for field, msg := range invalid.Fields {
			problems = append(problems, "ADMIN_"+strings.ToUpper(field)+": "+msg)
		}
		slices.Sort(problems)
		return "", errors.New(strings.Join(problems, "\n"))
	case errors.Is(err, auth.ErrEmailTaken):
		existing, _, err := accounts.FindByEmail(ctx, strings.TrimSpace(in.Email))
		if err != nil {
			return "", err
		}
		// Anyone can register any email, so never promote an existing account.
		if existing.Role != auth.RoleAdmin {
			return "", errors.New("ADMIN_EMAIL already belongs to a customer account; use another email")
		}
		return "Admin already exists; nothing changed.", nil
	case err != nil:
		return "", err
	}
	return "Created admin " + u.Email + ".", nil
}
