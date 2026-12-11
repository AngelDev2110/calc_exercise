package httpapi

import (
	"io/fs"
	"log"
	"net/http"
	"os"
	"path"
	"strings"

	"calc-exercise/backend/internal/calculator"
)

// Config controls HTTP routing, CORS, and optional static SPA serving.
type Config struct {
	CORSOrigin string
	StaticDir  string
}

// NewRouter builds the HTTP handler with all calculator routes and middleware.
func NewRouter(cfg Config) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", handleHealth)
	mux.HandleFunc("/health", methodNotAllowed("GET"))

	registerPost(mux, "/api/v1/add", handleBinary("add", calculator.Add))
	registerPost(mux, "/api/v1/subtract", handleBinary("subtract", calculator.Subtract))
	registerPost(mux, "/api/v1/multiply", handleBinary("multiply", calculator.Multiply))
	registerPost(mux, "/api/v1/divide", handleBinary("divide", calculator.Divide))
	registerPost(mux, "/api/v1/power", handleBinary("power", calculator.Power))
	registerPost(mux, "/api/v1/sqrt", handleUnary("sqrt", calculator.Sqrt))
	registerPost(mux, "/api/v1/percent", handleUnary("percent", calculator.Percent))

	mux.HandleFunc("/api", handleNotFound)
	mux.HandleFunc("/api/", handleNotFound)

	if cfg.StaticDir != "" {
		mux.Handle("/", newSPAHandler(os.DirFS(cfg.StaticDir)))
	} else {
		mux.HandleFunc("/", handleNotFound)
	}

	corsOrigin := cfg.CORSOrigin
	if corsOrigin == "" {
		corsOrigin = "*"
	}

	return corsMiddleware(corsOrigin, recoverMiddleware(mux))
}

func registerPost(mux *http.ServeMux, pattern string, handler http.HandlerFunc) {
	mux.HandleFunc("POST "+pattern, handler)
	mux.HandleFunc(pattern, methodNotAllowed("POST"))
}

func methodNotAllowed(allowed string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Allow", allowed)
		writeError(w, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "method not allowed")
	}
}

func handleNotFound(w http.ResponseWriter, _ *http.Request) {
	writeError(w, http.StatusNotFound, "NOT_FOUND", "endpoint not found")
}

func corsMiddleware(origin string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if origin != "*" {
			w.Header().Set("Vary", "Origin")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func recoverMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				log.Printf("panic recovered on %s %s: %v", r.Method, r.URL.Path, rec)
				writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "internal server error")
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func newSPAHandler(fsys fs.FS) http.Handler {
	fileServer := http.FileServerFS(fsys)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			methodNotAllowed("GET")(w, r)
			return
		}

		rel := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		if rel == "" {
			rel = "index.html"
		}

		if info, err := fs.Stat(fsys, rel); err == nil && !info.IsDir() {
			fileServer.ServeHTTP(w, r)
			return
		}

		if _, err := fs.Stat(fsys, "index.html"); err != nil {
			handleNotFound(w, r)
			return
		}
		http.ServeFileFS(w, r, fsys, "index.html")
	})
}
