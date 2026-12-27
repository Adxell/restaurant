package server

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"testing/fstest"
	"time"

	"restaurant/internal/auth"
	"restaurant/internal/menu"
	"restaurant/internal/orders"
	"restaurant/internal/promotions"
)

func TestImages(t *testing.T) {
	parent := t.TempDir()
	dir := filepath.Join(parent, "images")
	if err := os.MkdirAll(filepath.Join(dir, "folder.jpg"), 0o755); err != nil {
		t.Fatal(err)
	}
	for _, f := range []string{filepath.Join(dir, "soda.jpg"), filepath.Join(dir, "notes.md"), filepath.Join(parent, "secret.jpg")} {
		if err := os.WriteFile(f, []byte("photo"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Symlink(filepath.Join(parent, "secret.jpg"), filepath.Join(dir, "link.jpg")); err != nil {
		t.Fatal(err)
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	h := New(fakeDB{}, auth.New(nil, time.UTC, true), menu.New(nil), promotions.New(nil, time.UTC), orders.New(nil), root.FS(), fstest.MapFS{"soda.mp4": {Data: []byte("0123456789")}, "soda.jpg": {}})

	for file, status := range map[string]int{
		"soda.jpg": 200, "missing.jpg": 404, "notes.md": 404, "folder.jpg": 404, "link.jpg": 404,
		"..%2Fsecret.jpg": 404, "": 404,
	} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest("GET", "/api/v1/images/"+file, nil))
		if rec.Code != status {
			t.Errorf("%q: got %d, want %d", file, rec.Code, status)
		}
		if status == 200 && (rec.Header().Get("Content-Type") != "image/jpeg" || rec.Body.String() != "photo") {
			t.Errorf("%q: got %v %s", file, rec.Header(), rec.Body)
		}
	}

	// Safari only plays videos from servers that can send part of a file.
	r := httptest.NewRequest("GET", "/api/v1/videos/soda.mp4", nil)
	r.Header.Set("Range", "bytes=2-4")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, r)
	if rec.Code != 206 || rec.Body.String() != "234" || rec.Header().Get("Content-Type") != "video/mp4" {
		t.Errorf("video range: got %d %v %s", rec.Code, rec.Header(), rec.Body)
	}
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/api/v1/videos/soda.jpg", nil))
	if rec.Code != 404 {
		t.Errorf("photo from the videos folder: got %d", rec.Code)
	}
}
