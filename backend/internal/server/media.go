package server

import (
	"io/fs"
	"net/http"
	"path"
	"slices"
	"strings"
	"time"
)

var (
	photoTypes = []string{".jpg", ".jpeg", ".png", ".webp"}
	videoTypes = []string{".mp4", ".webm"}
)

func media(dir fs.FS, extensions []string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		name := r.PathValue("file")
		if !slices.Contains(extensions, strings.ToLower(path.Ext(name))) {
			notFound(w, r)
			return
		}
		if info, err := fs.Stat(dir, name); err != nil || !info.Mode().IsRegular() {
			notFound(w, r)
			return
		}
		// Slow phones may need longer than the server's usual limit. Not every
		// ResponseWriter supports this, and then the usual limit applies.
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(5 * time.Minute))
		w.Header().Set("Cache-Control", "public, max-age=3600")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		http.ServeFileFS(w, r, dir, name)
	}
}
