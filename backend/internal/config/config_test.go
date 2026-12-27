package config

import "testing"

func TestLoad(t *testing.T) {
	t.Setenv("RESTAURANT_TZ", "Europe/Madrid")
	t.Setenv("ADDR", "")
	t.Setenv("COOKIE_SECURE", "")
	c, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if c.Location.String() != "Europe/Madrid" || c.Addr != ":8080" || !c.SecureCookies {
		t.Fatalf("unexpected config: %+v", c)
	}
}

func TestLoadRejectsUnknownTimeZone(t *testing.T) {
	t.Setenv("RESTAURANT_TZ", "Mars/Olympus")
	if _, err := Load(); err == nil {
		t.Fatal("expected an error")
	}
}

func TestLoadRejectsUnclearCookieSecure(t *testing.T) {
	t.Setenv("COOKIE_SECURE", "maybe")
	if _, err := Load(); err == nil {
		t.Fatal("expected an error")
	}
}
