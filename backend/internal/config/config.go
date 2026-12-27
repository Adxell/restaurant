package config

import (
	"fmt"
	"os"
	"strconv"
	"time"
	_ "time/tzdata" // the runtime image has no time zone database
)

type Config struct {
	Addr     string
	Location *time.Location
	// SecureCookies limits the session cookie to HTTPS. Only turn it off for
	// local development.
	SecureCookies bool
	ImagesDir     string
	VideosDir     string
}

func Load() (Config, error) {
	tz := getenv("RESTAURANT_TZ", "America/Bogota")
	loc, err := time.LoadLocation(tz)
	if err != nil {
		return Config{}, fmt.Errorf("RESTAURANT_TZ: %w", err)
	}
	secure, err := strconv.ParseBool(getenv("COOKIE_SECURE", "true"))
	if err != nil {
		return Config{}, fmt.Errorf("COOKIE_SECURE: %w", err)
	}
	return Config{Addr: getenv("ADDR", ":8080"), Location: loc, SecureCookies: secure,
		ImagesDir: getenv("IMAGES_DIR", "images"), VideosDir: getenv("VIDEOS_DIR", "videos")}, nil
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
