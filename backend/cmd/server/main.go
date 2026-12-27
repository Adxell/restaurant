package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"restaurant/internal/auth"
	"restaurant/internal/config"
	"restaurant/internal/database"
	"restaurant/internal/menu"
	"restaurant/internal/orders"
	"restaurant/internal/promotions"
	"restaurant/internal/server"
)

func main() {
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	cfg, err := config.Load()
	if err != nil {
		return err
	}
	pool, err := database.Open(ctx, "")
	if err != nil {
		return err
	}
	defer pool.Close()
	if err := database.Migrate(ctx, pool); err != nil {
		return err
	}

	// A Root also stops links from reaching files outside the folder.
	photos, err := os.OpenRoot(cfg.ImagesDir)
	if err != nil {
		return err
	}
	defer photos.Close()
	videos, err := os.OpenRoot(cfg.VideosDir)
	if err != nil {
		return err
	}
	defer videos.Close()

	srv := &http.Server{
		Addr: cfg.Addr,
		Handler: server.New(pool, auth.New(pool, cfg.Location, cfg.SecureCookies), menu.New(pool),
			promotions.New(pool, cfg.Location), orders.New(pool), photos.FS(), videos.FS()),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       time.Minute,
	}
	errs := make(chan error, 1)
	go func() { errs <- srv.ListenAndServe() }()
	slog.Info("listening", "addr", cfg.Addr, "timezone", cfg.Location.String())

	select {
	case err := <-errs:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdown); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
