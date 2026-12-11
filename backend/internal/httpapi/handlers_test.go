package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"calc-exercise/backend/internal/calculator"
)

func TestHealthEndpoint(t *testing.T) {
	router := NewRouter(Config{})

	t.Run("GET returns ok", func(t *testing.T) {
		rec := doRequest(router, http.MethodGet, "/health", "")
		assertStatusAndJSON(t, rec, http.StatusOK)

		var got healthResponse
		if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
			t.Fatalf("decode response: %v", err)
		}
		if got.Status != "ok" {
			t.Fatalf("status = %q, want %q", got.Status, "ok")
		}
	})

	t.Run("POST returns 405 with Allow GET", func(t *testing.T) {
		rec := doRequest(router, http.MethodPost, "/health", "")
		assertErrorResponse(t, rec, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED")
		if allow := rec.Header().Get("Allow"); allow != "GET" {
			t.Fatalf("Allow = %q, want %q", allow, "GET")
		}
	})
}

func TestOperationEndpointsSuccess(t *testing.T) {
	router := NewRouter(Config{})

	tests := []struct {
		name   string
		path   string
		body   string
		wantOp string
		want   float64
	}{
		{name: "add", path: "/api/v1/add", body: `{"a":10,"b":5}`, wantOp: "add", want: 15},
		{name: "add zeros accepted as explicit values", path: "/api/v1/add", body: `{"a":0,"b":0}`, wantOp: "add", want: 0},
		{name: "subtract", path: "/api/v1/subtract", body: `{"a":10,"b":15}`, wantOp: "subtract", want: -5},
		{name: "multiply", path: "/api/v1/multiply", body: `{"a":3.5,"b":2}`, wantOp: "multiply", want: 7},
		{name: "divide", path: "/api/v1/divide", body: `{"a":9,"b":4}`, wantOp: "divide", want: 2.25},
		{name: "power", path: "/api/v1/power", body: `{"a":2,"b":10}`, wantOp: "power", want: 1024},
		{name: "sqrt positive", path: "/api/v1/sqrt", body: `{"value":16}`, wantOp: "sqrt", want: 4},
		{name: "sqrt zero accepted", path: "/api/v1/sqrt", body: `{"value":0}`, wantOp: "sqrt", want: 0},
		{name: "percent", path: "/api/v1/percent", body: `{"value":15}`, wantOp: "percent", want: 0.15},
		{name: "percent zero accepted", path: "/api/v1/percent", body: `{"value":0}`, wantOp: "percent", want: 0},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			rec := doRequest(router, http.MethodPost, tc.path, tc.body)
			assertStatusAndJSON(t, rec, http.StatusOK)

			var got calcResponse
			if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
				t.Fatalf("decode response: %v", err)
			}
			if got.Operation != tc.wantOp || got.Result != tc.want {
				t.Fatalf("got = %+v, want {Operation:%s Result:%v}", got, tc.wantOp, tc.want)
			}
		})
	}
}

func TestRequestValidationErrors(t *testing.T) {
	router := NewRouter(Config{})
	oversized := `{"a":1,"b":2}` + strings.Repeat(" ", maxBodyBytes)
	oversizedTrailing := `{"a":1,"b":2}` + strings.Repeat(" ", maxBodyBytes) + `{}`

	tests := []struct {
		name       string
		path       string
		body       string
		nilBody    bool
		wantStatus int
		wantCode   string
	}{
		{name: "empty body", path: "/api/v1/add", body: "", wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "nil body", path: "/api/v1/add", nilBody: true, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "malformed json", path: "/api/v1/add", body: `{"a":1,`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "array instead of object", path: "/api/v1/add", body: `[1,2]`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "string operand instead of number", path: "/api/v1/add", body: `{"a":"10","b":5}`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "string value on unary", path: "/api/v1/sqrt", body: `{"value":"9"}`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "unknown field on binary", path: "/api/v1/add", body: `{"a":1,"b":2,"c":3}`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "unknown field on unary", path: "/api/v1/sqrt", body: `{"value":9,"extra":1}`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "trailing json object", path: "/api/v1/add", body: `{"a":1,"b":2}{"a":3,"b":4}`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "trailing garbage on unary", path: "/api/v1/percent", body: `{"value":50} garbage`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "number overflowing json float64", path: "/api/v1/add", body: `{"a":1e500,"b":1}`, wantStatus: http.StatusBadRequest, wantCode: "INVALID_JSON"},
		{name: "missing a", path: "/api/v1/add", body: `{"b":5}`, wantStatus: http.StatusBadRequest, wantCode: "MISSING_FIELD"},
		{name: "missing b", path: "/api/v1/add", body: `{"a":5}`, wantStatus: http.StatusBadRequest, wantCode: "MISSING_FIELD"},
		{name: "null a", path: "/api/v1/add", body: `{"a":null,"b":5}`, wantStatus: http.StatusBadRequest, wantCode: "MISSING_FIELD"},
		{name: "missing value on unary", path: "/api/v1/sqrt", body: `{}`, wantStatus: http.StatusBadRequest, wantCode: "MISSING_FIELD"},
		{name: "null value on unary", path: "/api/v1/percent", body: `{"value":null}`, wantStatus: http.StatusBadRequest, wantCode: "MISSING_FIELD"},
		{name: "oversized payload in body", path: "/api/v1/add", body: strings.Repeat(" ", maxBodyBytes+10) + `{"a":1,"b":2}`, wantStatus: http.StatusRequestEntityTooLarge, wantCode: "BODY_TOO_LARGE"},
		{name: "oversized trailing whitespace", path: "/api/v1/add", body: oversized, wantStatus: http.StatusRequestEntityTooLarge, wantCode: "BODY_TOO_LARGE"},
		{name: "oversized trailing token", path: "/api/v1/add", body: oversizedTrailing, wantStatus: http.StatusRequestEntityTooLarge, wantCode: "BODY_TOO_LARGE"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			var req *http.Request
			if tc.nilBody {
				req = httptest.NewRequest(http.MethodPost, tc.path, nil)
				req.Body = nil
			} else {
				req = httptest.NewRequest(http.MethodPost, tc.path, strings.NewReader(tc.body))
			}
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			assertErrorResponse(t, rec, tc.wantStatus, tc.wantCode)
		})
	}
}

func TestDomainErrors(t *testing.T) {
	router := NewRouter(Config{})

	tests := []struct {
		name     string
		path     string
		body     string
		wantCode string
	}{
		{name: "division by zero", path: "/api/v1/divide", body: `{"a":10,"b":0}`, wantCode: "DIVISION_BY_ZERO"},
		{name: "negative sqrt", path: "/api/v1/sqrt", body: `{"value":-4}`, wantCode: "NEGATIVE_SQRT"},
		{name: "negative base fractional power", path: "/api/v1/power", body: `{"a":-2,"b":0.5}`, wantCode: "DOMAIN_ERROR"},
		{name: "zero to negative power", path: "/api/v1/power", body: `{"a":0,"b":-2}`, wantCode: "DOMAIN_ERROR"},
		{name: "power overflow", path: "/api/v1/power", body: `{"a":10,"b":400}`, wantCode: "OVERFLOW"},
		{name: "multiply overflow", path: "/api/v1/multiply", body: `{"a":1e200,"b":1e200}`, wantCode: "OVERFLOW"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			rec := doRequest(router, http.MethodPost, tc.path, tc.body)
			assertErrorResponse(t, rec, http.StatusUnprocessableEntity, tc.wantCode)
		})
	}
}

func TestWriteCalcErrorFallbackBranches(t *testing.T) {
	t.Run("invalid number maps to 400", func(t *testing.T) {
		rec := httptest.NewRecorder()
		writeCalcError(rec, calculator.ErrInvalidNumber)
		assertErrorResponse(t, rec, http.StatusBadRequest, "INVALID_NUMBER")
	})

	t.Run("unexpected error maps to 500", func(t *testing.T) {
		rec := httptest.NewRecorder()
		writeCalcError(rec, errors.New("unexpected failure"))
		assertErrorResponse(t, rec, http.StatusInternalServerError, "INTERNAL_ERROR")
	})
}

func TestRoutingErrors(t *testing.T) {
	router := NewRouter(Config{})

	t.Run("unknown routes return JSON 404", func(t *testing.T) {
		for _, path := range []string{"/api", "/api/v1/unknown", "/does-not-exist"} {
			rec := doRequest(router, http.MethodGet, path, "")
			assertErrorResponse(t, rec, http.StatusNotFound, "NOT_FOUND")
		}
	})

	t.Run("wrong HTTP methods on operation routes return JSON 405", func(t *testing.T) {
		for _, tc := range []struct {
			method string
			path   string
		}{
			{http.MethodGet, "/api/v1/add"},
			{http.MethodPut, "/api/v1/subtract"},
			{http.MethodDelete, "/api/v1/divide"},
			{http.MethodGet, "/api/v1/sqrt"},
			{http.MethodPatch, "/api/v1/percent"},
		} {
			rec := doRequest(router, tc.method, tc.path, "")
			assertErrorResponse(t, rec, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED")
			if allow := rec.Header().Get("Allow"); allow != "POST" {
				t.Fatalf("%s %s Allow = %q, want %q", tc.method, tc.path, allow, "POST")
			}
		}
	})
}

func TestCORSMiddleware(t *testing.T) {
	t.Run("default wildcard origin handles preflight", func(t *testing.T) {
		router := NewRouter(Config{})
		rec := doRequest(router, http.MethodOptions, "/api/v1/add", "")
		if rec.Code != http.StatusNoContent {
			t.Fatalf("status = %d, want 204", rec.Code)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "*" {
			t.Fatalf("Access-Control-Allow-Origin = %q, want *", got)
		}
		if got := rec.Header().Get("Vary"); got != "" {
			t.Fatalf("Vary = %q, want empty for wildcard origin", got)
		}
	})

	t.Run("explicit origin sets Vary Origin", func(t *testing.T) {
		router := NewRouter(Config{CORSOrigin: "http://localhost:5173"})
		rec := doRequest(router, http.MethodPost, "/api/v1/add", `{"a":1,"b":2}`)
		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:5173" {
			t.Fatalf("Access-Control-Allow-Origin = %q, want http://localhost:5173", got)
		}
		if got := rec.Header().Get("Vary"); got != "Origin" {
			t.Fatalf("Vary = %q, want Origin", got)
		}
	})
}

func TestRecoverMiddleware(t *testing.T) {
	panicking := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	})
	handler := corsMiddleware("*", recoverMiddleware(panicking))

	rec := doRequest(handler, http.MethodPost, "/api/v1/add", `{}`)
	assertErrorResponse(t, rec, http.StatusInternalServerError, "INTERNAL_ERROR")
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "*" {
		t.Fatalf("CORS header missing on recovered 500: got %q", got)
	}
}

func TestStaticSPAServing(t *testing.T) {
	dir := t.TempDir()
	assetsDir := filepath.Join(dir, "assets")
	if err := os.MkdirAll(assetsDir, 0o755); err != nil {
		t.Fatalf("mkdir assets: %v", err)
	}
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<!doctype html><div id=\"root\">app</div>"), 0o644); err != nil {
		t.Fatalf("write index.html: %v", err)
	}
	if err := os.WriteFile(filepath.Join(assetsDir, "app.js"), []byte("console.log('ok');"), 0o644); err != nil {
		t.Fatalf("write app.js: %v", err)
	}

	router := NewRouter(Config{StaticDir: dir})

	t.Run("root serves index.html", func(t *testing.T) {
		rec := doRequest(router, http.MethodGet, "/", "")
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `id="root"`) {
			t.Fatalf("status=%d body=%q", rec.Code, rec.Body.String())
		}
	})

	t.Run("static asset served directly", func(t *testing.T) {
		rec := doRequest(router, http.MethodGet, "/assets/app.js", "")
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "console.log('ok')") {
			t.Fatalf("status=%d body=%q", rec.Code, rec.Body.String())
		}
	})

	t.Run("unknown client route falls back to index.html", func(t *testing.T) {
		rec := doRequest(router, http.MethodGet, "/calculator/history", "")
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `id="root"`) {
			t.Fatalf("status=%d body=%q", rec.Code, rec.Body.String())
		}
	})

	t.Run("path traversal never escapes static dir", func(t *testing.T) {
		parent := t.TempDir()
		staticSubdir := filepath.Join(parent, "public")
		if err := os.MkdirAll(staticSubdir, 0o755); err != nil {
			t.Fatalf("mkdir public: %v", err)
		}
		if err := os.WriteFile(filepath.Join(staticSubdir, "index.html"), []byte("<!doctype html>ok"), 0o644); err != nil {
			t.Fatalf("write index.html: %v", err)
		}
		if err := os.WriteFile(filepath.Join(parent, "secret.txt"), []byte("TOP_SECRET"), 0o644); err != nil {
			t.Fatalf("write secret.txt: %v", err)
		}

		// Through ServeMux: path containing .. redirects to cleaned path, never serving parent/secret.txt.
		r := NewRouter(Config{StaticDir: staticSubdir})
		rec := doRequest(r, http.MethodGet, "/../secret.txt", "")
		if strings.Contains(rec.Body.String(), "TOP_SECRET") || rec.Code != http.StatusTemporaryRedirect {
			t.Fatalf("ServeMux traversal status=%d body=%q", rec.Code, rec.Body.String())
		}
		follow := doRequest(r, http.MethodGet, rec.Header().Get("Location"), "")
		if strings.Contains(follow.Body.String(), "TOP_SECRET") || follow.Code != http.StatusOK {
			t.Fatalf("ServeMux followed traversal status=%d body=%q", follow.Code, follow.Body.String())
		}

		// Direct SPA handler: ServeFileFS explicitly rejects .. with 400 Bad Request.
		spa := newSPAHandler(os.DirFS(staticSubdir))
		rec = doRequest(spa, http.MethodGet, "/../secret.txt", "")
		if strings.Contains(rec.Body.String(), "TOP_SECRET") || rec.Code != http.StatusBadRequest {
			t.Fatalf("SPA traversal status=%d body=%q", rec.Code, rec.Body.String())
		}
	})

	t.Run("unknown API route still returns JSON 404 instead of index.html", func(t *testing.T) {
		rec := doRequest(router, http.MethodGet, "/api/v1/missing", "")
		assertErrorResponse(t, rec, http.StatusNotFound, "NOT_FOUND")
	})

	t.Run("POST to static route returns 405", func(t *testing.T) {
		rec := doRequest(router, http.MethodPost, "/some-page", "")
		assertErrorResponse(t, rec, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED")
	})

	t.Run("empty static dir without index.html returns JSON 404", func(t *testing.T) {
		emptyRouter := NewRouter(Config{StaticDir: t.TempDir()})
		rec := doRequest(emptyRouter, http.MethodGet, "/", "")
		assertErrorResponse(t, rec, http.StatusNotFound, "NOT_FOUND")
	})
}

func doRequest(h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func assertStatusAndJSON(t *testing.T, rec *httptest.ResponseRecorder, wantStatus int) {
	t.Helper()
	if rec.Code != wantStatus {
		t.Fatalf("status = %d, want %d (body=%s)", rec.Code, wantStatus, rec.Body.String())
	}
	ct := rec.Header().Get("Content-Type")
	if !strings.HasPrefix(ct, "application/json") {
		t.Fatalf("Content-Type = %q, want application/json", ct)
	}
}

func assertErrorResponse(t *testing.T, rec *httptest.ResponseRecorder, wantStatus int, wantCode string) {
	t.Helper()
	assertStatusAndJSON(t, rec, wantStatus)

	var got errorResponse
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatalf("decode error response: %v (raw=%q)", err, rec.Body.String())
	}
	if got.Error.Code != wantCode {
		t.Fatalf("error.code = %q, want %q (message=%q)", got.Error.Code, wantCode, got.Error.Message)
	}
	if got.Error.Message == "" {
		t.Fatalf("error.message is empty for code %q", wantCode)
	}
}
