# Full-Stack Calculator

A full-stack calculator consisting of a **React + TypeScript** frontend consuming a **Go** REST microservice.

## Features

- **Core operations**: addition (`+`), subtraction (`−`), multiplication (`×`), division (`÷`)
- **Optional operations**: exponentiation (`xʸ`), square root (`√`), percentage (`%` — `value / 100` in the API, with Windows Calculator semantics in the UI so `100 + 50%` evaluates as `100 + 50 = 150`)
- **Frontend**: classic calculator keypad with stroke-matched inline SVG icons, full keyboard & clipboard support (`0-9`, `.`, `+ - * / ^ %`, `r` for `√`, `n` for `±`, `Ctrl/Cmd+C`, `Ctrl/Cmd+V`, `Enter`/`=`, `Backspace`, `Esc`/`Del`), length-scaled display, non-destructive error recovery, responsive centered mobile layout, and accessible ARIA semantics (`<output>`, `role="alert"`, `role="progressbar"`, `aria-pressed`, `:focus-visible`)
- **Backend**: Go standard library REST API (`net/http`), strict JSON decoding (1 KB cap, unknown-field & trailing-token rejection, explicit required-field checks), domain validation, CORS, panic recovery, and graceful shutdown
- **Testing & Docker**: unit tests with coverage reports for both layers, plus a single multi-stage `Dockerfile` (`21.5 MB`) serving both the React SPA and Go API together

---

## Project Structure

```text
calc_excercise/
├── backend/
│   ├── go.mod
│   ├── cmd/server/main.go            # Server entrypoint, env config, graceful shutdown
│   └── internal/
│       ├── calculator/               # Pure math operations, domain errors, unit tests
│       └── httpapi/                  # JSON handlers, routing, CORS, recovery, SPA handler, tests
├── frontend/
│   ├── package.json
│   ├── vite.config.ts                # Dev proxy (/api, /health -> :8080) & Vitest v8 coverage
│   └── src/
│       ├── api/                      # Typed fetch client & ApiError handling + tests
│       ├── hooks/                    # useCalculator state machine & AbortController + tests
│       ├── utils/                    # Input parsing & float display formatting + tests
│       └── components/               # Calculator, Display, Keypad + component/a11y tests
├── Dockerfile                        # Multi-stage Node + Go -> Alpine runtime
├── PLAN.md                           # Working plan, API contract & traceability
├── PROMPTS.md                        # Chronological AI prompt log
└── README.md
```

---

## Prerequisites

- **Docker** (to run frontend + backend together in one container), **or**
- **Go 1.26+** and **Node.js 22+ / npm** (for local development)

---

## Running the Application

### Option 1: Docker (Frontend + Backend Together)

```bash
docker build -t calculator-app .
docker run --rm -p 8080:8080 calculator-app
```

Open **http://localhost:8080** in your browser. The Go server serves the compiled React SPA alongside `/api/v1/*` and `/health` on port `8080`.

### Option 2: Local Development (Two Terminals)

**Terminal 1 — Backend (`http://localhost:8080`)**

```bash
cd backend
go run ./cmd/server
```

Supported environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP listen port |
| `CORS_ORIGIN` | `*` | Value for `Access-Control-Allow-Origin` |
| `STATIC_DIR` | *(empty)* | Optional path to built React `dist/` for single-origin SPA serving |

**Terminal 2 — Frontend (`http://localhost:5173`)**

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Vite automatically proxies `/api` and `/health` to `http://localhost:8080`. To target a different backend URL without the proxy, set `VITE_API_BASE_URL` (for example, `VITE_API_BASE_URL=http://localhost:8080`).

---

## REST API Reference

All endpoints accept and return `application/json`. Request bodies are capped at 1 KB, reject unknown fields and trailing data, and require explicit finite numeric fields.

### Endpoints

| Method | Path | Request Body | Success Response (`200 OK`) |
| --- | --- | --- | --- |
| `GET` | `/health` | — | `{"status":"ok"}` |
| `POST` | `/api/v1/add` | `{"a":10,"b":5}` | `{"operation":"add","result":15}` |
| `POST` | `/api/v1/subtract` | `{"a":10,"b":5}` | `{"operation":"subtract","result":5}` |
| `POST` | `/api/v1/multiply` | `{"a":10,"b":5}` | `{"operation":"multiply","result":50}` |
| `POST` | `/api/v1/divide` | `{"a":10,"b":5}` | `{"operation":"divide","result":2}` |
| `POST` | `/api/v1/power` | `{"a":2,"b":8}` | `{"operation":"power","result":256}` |
| `POST` | `/api/v1/sqrt` | `{"value":9}` | `{"operation":"sqrt","result":3}` |
| `POST` | `/api/v1/percent` | `{"value":50}` | `{"operation":"percent","result":0.5}` |

### `curl` Examples

**Health check:**
```bash
curl -s http://localhost:8080/health
# {"status":"ok"}
```

**Binary operation (addition):**
```bash
curl -s -X POST http://localhost:8080/api/v1/add \
  -H "Content-Type: application/json" \
  -d '{"a": 10, "b": 5}'
# {"operation":"add","result":15}
```

**Unary operation (square root):**
```bash
curl -s -X POST http://localhost:8080/api/v1/sqrt \
  -H "Content-Type: application/json" \
  -d '{"value": 9}'
# {"operation":"sqrt","result":3}
```

**Validation error (`400 Bad Request` — missing field):**
```bash
curl -i -s -X POST http://localhost:8080/api/v1/add \
  -H "Content-Type: application/json" \
  -d '{"a": 10}'
# HTTP/1.1 400 Bad Request
# {"error":{"code":"MISSING_FIELD","message":"missing required field: b"}}
```

**Domain error (`422 Unprocessable Entity` — division by zero):**
```bash
curl -i -s -X POST http://localhost:8080/api/v1/divide \
  -H "Content-Type: application/json" \
  -d '{"a": 10, "b": 0}'
# HTTP/1.1 422 Unprocessable Entity
# {"error":{"code":"DIVISION_BY_ZERO","message":"division by zero is not allowed"}}
```

**Domain error (`422 Unprocessable Entity` — negative square root):**
```bash
curl -i -s -X POST http://localhost:8080/api/v1/sqrt \
  -H "Content-Type: application/json" \
  -d '{"value": -4}'
# HTTP/1.1 422 Unprocessable Entity
# {"error":{"code":"NEGATIVE_SQRT","message":"square root of a negative number is not allowed"}}
```

### Error Status Codes

| Status | `error.code` | Cause |
| --- | --- | --- |
| `400` | `INVALID_JSON` | Empty/malformed JSON, wrong types, unknown fields, or trailing tokens |
| `400` | `MISSING_FIELD` | Missing or `null` required `a`, `b`, or `value` field |
| `400` | `INVALID_NUMBER` | Non-finite numeric input |
| `404` | `NOT_FOUND` | Unknown API route |
| `405` | `METHOD_NOT_ALLOWED` | Unsupported HTTP method on a valid route (sets `Allow` header) |
| `413` | `BODY_TOO_LARGE` | Request body exceeds 1 KB |
| `422` | `DIVISION_BY_ZERO` | `divide` with `b == 0` |
| `422` | `NEGATIVE_SQRT` | `sqrt` with `value < 0` |
| `422` | `DOMAIN_ERROR` | Undefined math operation (e.g., `(-2)^0.5`, `0^(-1)`) |
| `422` | `OVERFLOW` | Calculation overflows IEEE 754 `float64` |
| `500` | `INTERNAL_ERROR` | Unexpected panic caught by recovery middleware |

---

## Testing & Coverage

### Backend (Go)

```bash
cd backend
go test -v -coverprofile coverage.out ./internal/...
go tool cover -func=coverage.out
```

Optional HTML coverage report (`backend/coverage.html`):

```bash
go tool cover -html=coverage.out -o coverage.html
```

*(Note: on Windows PowerShell, quote `-func=coverage.out` as `"-func=coverage.out"`.)*

**Observed coverage:**
- `internal/calculator`: **100.0%** statements
- `internal/httpapi`: **100.0%** statements
- All packages (`go test -cover ./...`): **87.2%** (`cmd/server/main.go` is process/signal startup wiring)

### Frontend (Vitest + React Testing Library)

```bash
cd frontend
npm test              # run unit & component tests once
npm run test:coverage # run tests with v8 text + HTML + lcov coverage reports
npm run build         # TypeScript typecheck (tsc --noEmit) + production Vite build
```

HTML coverage report is written to `frontend/coverage/index.html`.

**Observed coverage (36 tests across 5 test files):**
- **All files**: **91.31%** statements · **86.64%** branches · **94.44%** functions
- `src/api`: **100%** · `src/utils`: **100%** · `src/components`: **95.48%** · `src/hooks`: **83.95%**

---

## Design Decisions & Assumptions

1. **Per-operation REST endpoints**: Using `POST /api/v1/{add,subtract,multiply,divide,power,sqrt,percent}` gives binary (`{"a","b"}`) and unary (`{"value"}`) operations explicit, self-documenting request schemas without optional/ignored fields, and uses `*float64` pointers in Go DTOs so explicit `0` inputs are distinguished from omitted fields.
2. **Percentage semantics**: Backend `POST /api/v1/percent` is a pure unary operation (`value / 100`). On the frontend, during `+` and `−` the UI follows Windows Calculator semantics by composing `/api/v1/percent` with `/api/v1/multiply` against the left operand (`100 + 50% -> 100 + 50 = 150`), while `×`/`÷` and standalone `%` use `value / 100` directly (`200 × 50% -> 200 × 0.5 = 100`, `50% -> 0.5`).
3. **Zero external backend dependencies**: The Go service uses only the standard library (Go 1.22+ `http.ServeMux` method+path routing, `os.DirFS`/`http.FileServerFS`, `encoding/json`, `math`, `net/http/httptest`), keeping the microservice small, idiomatic, and easy to audit.
4. **`400` vs `422` error separation**: Malformed/missing JSON payloads return `400 Bad Request`, while syntactically valid requests that violate mathematical domain rules (division by zero, negative square root, undefined powers, overflow) return `422 Unprocessable Entity`.
5. **Floating-point arithmetic & display formatting**: Backend arithmetic uses IEEE 754 `float64` with non-finite rejection, `-0` normalization to `+0`, and standard `0^0 = 1`. The frontend formats results to 12 significant digits (`formatResult`) so users see `0.3` instead of `0.30000000000000004`, while API consumers receive exact numeric JSON values.
6. **Single multi-stage Dockerfile**: Packaging the built React bundle into the Go server runtime (`STATIC_DIR=/app/static`) avoids multi-process container orchestration and yields a non-root `21.5 MB` Alpine image while keeping frontend and backend cleanly decoupled during local development.
7. **Classic keypad UX & accessibility**: Built a responsive 4-column desk-instrument keypad with stroke-matched inline SVG icons, full keyboard & clipboard shortcuts (tracking `pointerdown` vs `Tab` focus so mouse-click + `Enter` evaluates cleanly without re-activating the focused button), non-destructive error recovery preserving pending operands, `AbortController` cancellation on Clear, indeterminate top progress bar (`role="progressbar"`), `<output>` live results, assertive `role="alert"` error messaging, and mobile thumb-friendly touch targets.

---

## AI Prompt Log

All prompts used during development are recorded verbatim in [PROMPTS.md](./PROMPTS.md), alongside the working execution plan in [PLAN.md](./PLAN.md).
