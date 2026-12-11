# Calculator Full-Stack Take-Home — Working Plan

## Instructions for the AI
1. **Session startup**: At the start of every session, read `PLAN.md` and `PROMPTS.md` in full before doing anything else.
2. **Scope discipline**: Work **only** on the first unchecked task (`- [ ]`) unless the user explicitly asks otherwise.
3. **Completion protocol**: When a task is complete:
   - Verify it actually works and all relevant tests pass. Never mark a task done unless verified.
   - Change `- [ ]` to `- [x]` in this file.
   - Update **Current status** below.
   - Append an entry to `PROMPTS.md` (number, date, user's prompt verbatim, 1–3 line summary of what was done and changed).
4. **Decisions**: Record any new architectural decision, trade-off, or user clarification in **Decisions and assumptions** immediately.
5. **Ambiguity**: If a requirement or edge case is ambiguous, ask the user before assuming.
6. **Constraints**: 2–4 hour take-home scope. Prioritize correctness, clarity, and maintainability over extra features. Do not over-engineer.

---

## Current status
- **Current phase**: All phases complete (Phases 1–9) — ready for submission
- **Last completed task**: Phase 9 — Tasks 9.1–9.2 (Final verification, traceability audit, cleanup, and git commit check)
- **Next task**: None
- **Blockers**: None

---

## Architecture overview

### Local environment (verified 2026-12-10)
- Go `1.26.2` (`windows/386`), Node `v25.8.0`, npm `11.11.0`, Docker `29.8.2`

### Folder structure
```text
calc_excercise/
├── PLAN.md
├── PROMPTS.md
├── README.md
├── Dockerfile
├── .dockerignore
├── .gitignore
├── backend/
│   ├── go.mod
│   ├── cmd/server/main.go
│   └── internal/
│       ├── calculator/
│       │   ├── calculator.go
│       │   └── calculator_test.go
│       └── httpapi/
│           ├── router.go
│           ├── handlers.go
│           └── handlers_test.go
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── App.css
        ├── index.css
        ├── api/
        │   ├── calculatorApi.ts
        │   └── calculatorApi.test.ts
        ├── hooks/
        │   ├── useCalculator.ts
        │   └── useCalculator.test.ts
        ├── utils/
        │   ├── format.ts
        │   └── format.test.ts
        └── components/
            ├── Calculator.tsx
            ├── Calculator.test.tsx
            ├── Display.tsx
            └── Keypad.tsx
```

### Tech choices
- **Backend**: Go stdlib only (`net/http` with Go 1.22+ method/path routing, `encoding/json`, `math`, `testing`, `net/http/httptest`). Zero third-party dependencies.
- **Frontend**: React + TypeScript + Vite (`npm`), plain modular CSS (responsive mobile-first layout, no heavy UI framework), Vitest + React Testing Library + `@vitest/coverage-v8`.
- **Dev wiring**: Backend runs on `:8080` (`PORT` env var) with CORS enabled (`CORS_ORIGIN`, default `*`); Vite runs on `:5173` and proxies `/api` and `/health` to `http://localhost:8080`.
- **Docker**: Single multi-stage `Dockerfile` builds React static assets with Node and compiles the Go server; at runtime, setting `STATIC_DIR` causes the Go server to serve the built SPA alongside `/api/v1/*` and `/health` on port `8080`.

### API contract

All API requests and responses use `Content-Type: application/json`. Request bodies are capped at 1 KB, disallow unknown JSON fields, reject trailing tokens, and require finite JSON numbers.

#### Endpoints
| Method | Path | Request body | Success (`200 OK`) |
| --- | --- | --- | --- |
| `GET` | `/health` | — | `{"status":"ok"}` |
| `POST` | `/api/v1/add` | `{"a":10,"b":5}` | `{"operation":"add","result":15}` |
| `POST` | `/api/v1/subtract` | `{"a":10,"b":5}` | `{"operation":"subtract","result":5}` |
| `POST` | `/api/v1/multiply` | `{"a":10,"b":5}` | `{"operation":"multiply","result":50}` |
| `POST` | `/api/v1/divide` | `{"a":10,"b":5}` | `{"operation":"divide","result":2}` |
| `POST` | `/api/v1/power` | `{"a":2,"b":8}` | `{"operation":"power","result":256}` |
| `POST` | `/api/v1/sqrt` | `{"value":9}` | `{"operation":"sqrt","result":3}` |
| `POST` | `/api/v1/percent` | `{"value":50}` | `{"operation":"percent","result":0.5}` |

#### Error format
```json
{
  "error": {
    "code": "DIVISION_BY_ZERO",
    "message": "division by zero is not allowed"
  }
}
```

#### Error status mapping
| HTTP Status | `error.code` | Trigger |
| --- | --- | --- |
| `400 Bad Request` | `INVALID_JSON` | Malformed JSON, empty body, trailing data, wrong field types, unknown fields |
| `400 Bad Request` | `MISSING_FIELD` | Missing required `a`, `b`, or `value` field |
| `400 Bad Request` | `INVALID_NUMBER` | Non-finite numeric input |
| `404 Not Found` | `NOT_FOUND` | Unknown `/api/*` endpoint |
| `405 Method Not Allowed` | `METHOD_NOT_ALLOWED` | Unsupported HTTP method on a valid API route |
| `413 Payload Too Large` | `BODY_TOO_LARGE` | Request body exceeds 1 KB |
| `422 Unprocessable Entity` | `DIVISION_BY_ZERO` | `divide` with `b == 0` |
| `422 Unprocessable Entity` | `NEGATIVE_SQRT` | `sqrt` with `value < 0` |
| `422 Unprocessable Entity` | `DOMAIN_ERROR` | Undefined math operation (e.g., `(-2)^0.5`, `0^(-1)`) |
| `422 Unprocessable Entity` | `OVERFLOW` | Result overflows `float64` (`±Inf` or `NaN`) |
| `500 Internal Server Error` | `INTERNAL_ERROR` | Unexpected panic caught by recovery middleware |

---

## Phases

### Phase 1: Setup
- [x] **1.1** Initialize Git repository, `.gitignore`, and top-level directories (`backend/`, `frontend/`).
- [x] **1.2** Initialize Go module (`backend/go.mod`) and create minimal package scaffolding.
- [x] **1.3** Scaffold Vite + React + TypeScript project in `frontend/` with Vitest, React Testing Library, `@vitest/coverage-v8`, test scripts (`test`, `test:coverage`), and Vite dev proxy to `:8080`.
- **Done when**: Git repo is initialized, `go test ./...` runs cleanly in `backend/`, and `npm run build` + `npm test` run cleanly in `frontend/`.

### Phase 2: Backend Logic
- [x] **2.1** Implement `backend/internal/calculator/calculator.go` with `Add`, `Subtract`, `Multiply`, `Divide`, `Power`, `Sqrt`, `Percent`, sentinel domain errors, input finiteness validation, overflow/domain checks, and `-0` normalization.
- **Done when**: `go build ./...` passes and all 7 operations + error cases are cleanly separated from HTTP concerns.

### Phase 3: Backend API
- [x] **3.1** Implement `backend/internal/httpapi/handlers.go` (strict JSON decoding with `*float64` required-field checks, 1 KB body cap, error-to-status mapping, and handlers for `/health` and all 7 operations).
- [x] **3.2** Implement `backend/internal/httpapi/router.go` (`http.ServeMux` routes, JSON 404/405 handling, CORS middleware, panic recovery middleware, and optional `STATIC_DIR` SPA serving).
- [x] **3.3** Implement `backend/cmd/server/main.go` (env config for `PORT`, `CORS_ORIGIN`, `STATIC_DIR`, HTTP server timeouts, graceful shutdown) and verify live endpoints with smoke requests.
- **Done when**: `go run ./cmd/server` starts cleanly and manual requests confirm `200`, `400`, `404`, `405`, and `422` JSON responses match the API contract.

### Phase 4: Backend Tests
- [x] **4.1** Write table-driven unit tests in `backend/internal/calculator/calculator_test.go` covering all 7 operations and edge cases (zero, negatives, decimals, overflow, NaN/Inf, division by zero, negative sqrt, invalid power, `-0`).
- [x] **4.2** Write HTTP unit tests in `backend/internal/httpapi/handlers_test.go` using `httptest` covering all routes, CORS preflight, bad/unknown/missing JSON fields, oversized body, 404/405, 422 domain errors, panic recovery, and static SPA serving.
- [x] **4.3** Run `go test -v -coverprofile=coverage.out ./...` and `go tool cover -func=coverage.out` to verify coverage.
- **Done when**: All backend tests pass with ≥ 90% statement coverage across `internal/calculator` and `internal/httpapi`.

### Phase 5: Frontend
- [x] **5.1** Implement `frontend/src/api/calculatorApi.ts` (typed fetch client for all 7 endpoints, `ApiError` class, network/JSON error handling) and `frontend/src/utils/format.ts` (input validation guards and display number formatting).
- [x] **5.2** Implement `frontend/src/hooks/useCalculator.ts` (classic calculator state machine: digits, decimal, `±`, `⌫`, `C`, binary ops `+ − × ÷ xʸ`, chained operations, immediate unary ops `√` and `%`, keyboard shortcuts, loading lock, error recovery).
- [x] **5.3** Implement responsive, accessible UI (`Display.tsx`, `Keypad.tsx`, `Calculator.tsx`, `App.tsx`, CSS) supporting desktop and mobile viewports, and verify end-to-end against the running Go backend.
- **Done when**: `tsc --noEmit` and `npm run build` succeed with zero errors, and the calculator UI works end-to-end against the live backend on desktop and mobile sizes.

### Phase 6: Frontend Tests
- [x] **6.1** Write unit tests for `format.ts` and `calculatorApi.ts` (mocked `fetch` covering success, structured API errors, and network failures).
- [x] **6.2** Write unit tests for `useCalculator.ts` (input validation, binary/chained operations, unary `sqrt`/`percent`, clear/backspace/sign toggle, error handling and recovery).
- [x] **6.3** Write component tests in `Calculator.test.tsx` (button interactions, keyboard input, loading state, error rendering, accessibility roles/labels) and run `npm run test:coverage`.
- **Done when**: All frontend tests pass and coverage is ≥ 85% across `src/api`, `src/hooks`, `src/utils`, and `src/components`.

### Phase 7: Docker
- [x] **7.1** Create `.dockerignore` and multi-stage `Dockerfile` (Node build stage → Go build stage → minimal runtime serving React static assets via `STATIC_DIR` + API on port `8080`).
- [x] **7.2** Build the Docker image and smoke-test both the frontend UI and REST API endpoints from the running container.
- **Done when**: `docker build` succeeds and `docker run -p 8080:8080` serves a working UI and API together at `http://localhost:8080`.

### Phase 8: README
- [x] **8.1** Write `README.md` with architecture summary, prerequisites, setup & run steps (local + Docker), unit test & coverage commands (with observed coverage), `curl` API examples (success and error cases), and design decisions/assumptions.
- **Done when**: Every command and example in `README.md` has been verified to work accurately.

### Phase 9: Final Review
- [x] **9.1** Run full backend test + coverage check, full frontend typecheck + build + test + coverage check, and Docker verification.
- [x] **9.2** Verify requirements traceability, verify `PROMPTS.md` completeness, clean up temporary coverage files, and confirm clean git commit history.
- **Done when**: Every task above is `[x]`, all tests pass, repo is clean, and all 5 deliverables are ready for submission.

---

## Requirements traceability

| Requirement / Deliverable | Mapped tasks |
| --- | --- |
| Core operations (`+`, `-`, `*`, `/`) | 2.1, 3.1, 4.1, 4.2, 5.1, 5.2, 5.3, 6.2, 6.3 |
| Optional operations (`power`, `sqrt`, `percent`) | 2.1, 3.1, 4.1, 4.2, 5.1, 5.2, 5.3, 6.2, 6.3 |
| Frontend: intuitive UI for input and results | 5.2, 5.3, 6.3 |
| Frontend: input validation and error handling | 5.1, 5.2, 5.3, 6.1, 6.2, 6.3 |
| Frontend: responsive design with basic mobile support | 5.3 |
| Backend: REST endpoints for operations | 3.1, 3.2, 3.3, 4.2 |
| Backend: input validation & edge cases (div by 0, invalid data, etc.) | 2.1, 3.1, 4.1, 4.2 |
| Backend: JSON responses | 3.1, 3.2, 4.2 |
| Clean, readable, idiomatic code (Go + React/TS) | All implementation tasks (Phases 2, 3, 5) |
| Deliverable 1: Git repository with frontend & backend code | 1.1–1.3, 9.2 |
| Deliverable 2: README (setup, run, API examples, design decisions) | 8.1 |
| Deliverable 3: Unit tests and coverage report (both layers) | 4.1–4.3, 6.1–6.3, 9.1 |
| Deliverable 4 (Optional): Dockerfile running frontend + backend together | 7.1, 7.2, 9.1 |
| Deliverable 5: Prompts log shared with reviewers (`PROMPTS.md`) | Updated after every task/phase, audited in 9.2 |

---

## Decisions and assumptions

1. **Operations scope (confirmed by user)**: Include core 4 (`add`, `subtract`, `multiply`, `divide`) plus all 3 optional operations (`power`, `sqrt`, `percent`). Backend `/api/v1/percent` computes unary `value / 100`; frontend composes it with `/api/v1/multiply` during `+`/`−` for Windows Calculator percentage semantics (`100 + 50% = 150`).
2. **REST API endpoint design (confirmed by user)**: Per-operation POST endpoints (`/api/v1/add`, `/subtract`, `/multiply`, `/divide`, `/power`, `/sqrt`, `/percent`) plus `GET /health`. Per-operation routes match the "REST endpoints" requirement literally and allow distinct binary (`{a, b}`) vs unary (`{value}`) schemas without optional/ignored fields.
3. **Frontend interaction model (confirmed by user)**: Classic calculator keypad (`0–9`, `.`, `±`, `⌫`, `C`, binary operators, unary `√` and `%`, `=`) with keyboard support and a clear expression/result display.
4. **Docker packaging (confirmed by user)**: Single multi-stage `Dockerfile` where the Go server serves the built React static assets when `STATIC_DIR` is set. Keeps container deployment single-process and simple while preserving clean local dev separation (Vite dev server + Go API).
5. **Go stdlib only**: Use Go 1.22+ enhanced `http.ServeMux` routing and standard library packages only—avoids unnecessary framework dependencies for a small microservice.
6. **HTTP status split (`400` vs `422`)**: Return `400 Bad Request` for malformed/missing/invalid JSON inputs and `422 Unprocessable Entity` for syntactically valid requests that violate mathematical domain rules (division by zero, negative square root, undefined power, overflow).
7. **Numeric representation**: Perform calculations in IEEE 754 `float64` on the backend (rejecting `NaN`/`Inf` inputs and outputs, normalizing `-0` to `0`, following IEEE 754 `0^0 = 1`) and format displayed numbers on the frontend to eliminate binary floating-point artifacts like `0.30000000000000004` while keeping exact numeric responses in the API.
8. **Frontend package manager & test stack**: Use `npm` (universally available without extra global installs) with Vite, React, TypeScript, Vitest, React Testing Library, and `@vitest/coverage-v8`.
9. **Post-review UI polish pass**: Refined the frontend into a warm stone/graphite desk-instrument palette with stroke-matched inline SVG icons, length-scaled overflow-free display, non-destructive plain-language error recovery, `pointerdown`/`Tab` hybrid `Enter` handling, indeterminate loading progress bar, keyboard/clipboard shortcuts (`r`, `n`, `Ctrl/Cmd+C`, `Ctrl/Cmd+V`), and centered mobile layout.
