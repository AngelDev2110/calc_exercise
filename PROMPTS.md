# Prompt Log

Chronological log of prompts used while building this project, maintained by the AI assistant.

---

## Entry #1 — 2026-12-10

### Prompt
> I'm a developer working on a take-home assignment. Don't write any application code yet. First, create the planning files that you (the AI) will use as your own source of truth and memory while we build this project step by step.
>
> ## The assignment
> Build a full-stack calculator: a React frontend (TypeScript preferred) that consumes a REST API from a backend microservice (Go preferred).
>
> Functional:
> - Operations: addition, subtraction, multiplication, division. Optional: exponentiation, square root, percentage.
> - Frontend: intuitive UI for input and results, input validation and error handling, responsive design with basic mobile support.
> - Backend: REST endpoints for the operations, input validation and edge cases (division by zero, invalid data), JSON responses.
>
> Non-functional:
> - Clean, readable, idiomatic code in both layers.
> - Unit tests for key functionality in both layers, with a coverage report.
> - Documentation: setup instructions, API usage examples, design rationale.
> - Optional: Dockerfile to run frontend and backend together.
>
> Deliverables:
> 1. Git repository with frontend and backend code
> 2. README with setup instructions, how to run both layers, API call examples, and design decisions/assumptions
> 3. Unit tests and coverage report
> 4. Optional: Dockerfile
> 5. The prompts used during the work, shared with the reviewers
>
> Constraints: about 2-4 hours of work. Prioritize correctness, clarity and maintainability over extra features. Don't over-engineer.
>
> ## Files to create
>
> ### 1. `PLAN.md` (your working memory)
> Write it for yourself, not for me. A future session of you, with no memory of this conversation, must be able to read this file and know exactly what to do next. Include:
> - **Instructions for the AI** (at the top): at the start of every session, read this file and `PROMPTS.md` first. Work only on the first unchecked task unless I say otherwise. When a task is done, mark it `- [x]`, update the "Current status" section, and add an entry to `PROMPTS.md`. Never mark something done unless it actually works and its tests pass.
> - **Current status**: the current phase, the last completed task, the next task, and any blockers.
> - **Architecture overview**: folder structure, tech choices, and the API contract (endpoint, request, response and error examples).
> - **Phases** with small tasks as checkboxes (`- [ ]`): setup, backend logic, backend API, backend tests, frontend, frontend tests, Docker, README, final review. Each phase has a "done when" criterion.
> - **Requirements traceability**: every requirement and deliverable above mapped to the task(s) that cover it.
> - **Decisions and assumptions**: a running list that you update as we make choices, to be used later in the README.
>
> ### 2. `PROMPTS.md` (prompt log, filled in by you)
> You are responsible for keeping this file up to date, I won't edit it. After each task or phase, append an entry with: a number, the date, my prompt (verbatim), and a 1-3 line summary of what you did and what changed. Start with entry #1, which is this prompt.
>
> ## Rules
> - Keep both files concise and actionable, with no filler.
> - If something in the requirements is ambiguous, ask me before assuming. Record the answer in the decisions list.
> - After creating the files, stop and wait for my confirmation before starting the first task.

### Clarifications confirmed
- Operations: Core 4 + optional (`add`, `subtract`, `multiply`, `divide`, `power`, `sqrt`, `percent` as `value / 100`).
- API shape: Per-operation `POST /api/v1/{operation}` endpoints + `GET /health`.
- UI style: Classic calculator keypad with keyboard support and display.
- Docker: Single multi-stage `Dockerfile` (Go binary serving built React static assets).

### Summary
Checked local toolchain versions (Go 1.26.2, Node 25.8.0, npm 11.11.0, Docker 29.8.2) and clarified four scope/design ambiguities with the user. Created `PLAN.md` with AI instructions, current status, architecture & API contract, 9 phased checklists, requirements traceability, and decisions log, and initialized `PROMPTS.md` with Entry #1. No application code was written; waiting for user confirmation before starting Phase 1.


---

## Entry #2 — 2026-12-10

### Prompt
> Start with fase 1

### Summary
Completed Phase 1 (Setup): initialized the Git repository (`main`) with `.gitignore`, initialized the Go module (`calc-exercise/backend`) with `cmd/server`, `internal/calculator`, and `internal/httpapi` package scaffolding, and scaffolded the Vite + React + TypeScript frontend with Vitest, React Testing Library, `@vitest/coverage-v8`, and `/api` + `/health` dev proxy. Verified `go build ./...`, `go test ./...`, `npm run build`, and `npm run test:coverage` all pass cleanly.


---

## Entry #3 — 2026-12-10

### Prompt
> start the phase two, ask any doubt if needed

### Summary
Completed Phase 2 (Backend Logic): implemented `Add`, `Subtract`, `Multiply`, `Divide`, `Power`, `Sqrt`, and `Percent` with sentinel domain errors (`ErrInvalidNumber`, `ErrDivisionByZero`, `ErrNegativeSqrt`, `ErrDomainError`, `ErrOverflow`), finiteness/overflow/domain checks, and `-0` normalization in `backend/internal/calculator/calculator.go`, and removed placeholder `doc.go`. Added a focused smoke test in `backend/internal/calculator/calculator_test.go` and verified `go build ./...` and `go test -v ./...` pass.


---

## Entry #4 — 2026-12-10

### Prompt
> continue with phase 3 

### Summary
Completed Phase 3 (Backend API): implemented strict JSON decoding, required-field validation, 1 KB body limit, and operation/health handlers in `backend/internal/httpapi/handlers.go`; wired routes, JSON 404/405 responses, CORS, panic recovery, and optional `STATIC_DIR` SPA serving in `backend/internal/httpapi/router.go`; and implemented graceful-shutdown server startup in `backend/cmd/server/main.go`. Verified with `httptest` smoke tests (`handlers_test.go`) and live HTTP smoke probes confirming `200`, `400`, `404`, `405`, and `422` JSON responses.


---

## Entry #5 — 2026-12-10

### Prompt
> continue with the phase 4 focusing in real-kind test of real possible cases and edge cases

### Summary
Completed Phase 4 (Backend Tests): expanded `backend/internal/calculator/calculator_test.go` with table-driven tests across all 7 operations (negatives, decimals, `-0` sign normalization, underflow/overflow, `NaN`/`Inf`, division by zero, negative `sqrt`, undefined powers) and removed a redundant NaN guard in `Power`. Expanded `backend/internal/httpapi/handlers_test.go` covering all endpoints (including explicit `0` operands), strict JSON/field/size validation (`400`/`413`), `422` domain errors, `404`/`405` routing, CORS preflight/`Vary`, panic recovery, and `STATIC_DIR` SPA + path-traversal blocking. Verified all tests pass with `100.0%` statement coverage across `internal/calculator` and `internal/httpapi`.


---

## Entry #6 — 2026-12-10

### Prompt
> go ahead and continue with phase 5

### Summary
Completed Phase 5 (Frontend): implemented typed REST client (`frontend/src/api/calculatorApi.ts`) with `ApiError` and network/response validation, formatting and input helpers (`frontend/src/utils/format.ts`), calculator state hook (`frontend/src/hooks/useCalculator.ts`) supporting chained binary ops, immediate unary ops (`√`, `%`), `AbortController` cancellation, and error recovery, plus responsive accessible UI components (`Display.tsx`, `Keypad.tsx`, `Calculator.tsx`, `App.tsx`, `index.css`, `App.css`). Verified `tsc --noEmit`, `vite build`, Vitest UI smoke test, and live Go-serving-React + API integration.


---

## Entry #7 — 2026-12-11

### Prompt
> start with phase 6

### Summary
Completed Phase 6 (Frontend Tests): added unit tests in `frontend/src/utils/format.test.ts` and `frontend/src/api/calculatorApi.test.ts`, hook state-machine tests in `frontend/src/hooks/useCalculator.test.ts`, and component/keyboard/accessibility tests in `frontend/src/components/Calculator.test.tsx`. Verified all 32 tests pass via `npm run test:coverage` with `93.05%` overall statement coverage (`src/api` 100%, `src/utils` 100%, `src/components` 95.63%, `src/hooks` 88.12%) and `npm run build` succeeds cleanly.


---

## Entry #8 — 2026-12-11

### Prompt
> keep on with phase 7

### Summary
Completed Task 7.1: created `.dockerignore` and a 3-stage `Dockerfile` (Node 22 frontend build → Go 1.26 static binary build → non-root Alpine 3.21 runtime serving both SPA static files via `STATIC_DIR` and the REST API on port `8080` with a `/health` healthcheck). Task 7.2 (`docker build` and container smoke test) is blocked because Docker Desktop's Linux engine daemon is not currently running; left 7.2 unchecked in `PLAN.md`.


---

## Entry #9 — 2026-12-11

### Prompt
> docker is up now, try again

### Summary
Completed Task 7.2 (Phase 7 complete): built `calculator-app:latest` (`21.5MB`) from the multi-stage `Dockerfile`, started the container on port `8080`, and verified the React HTML/JS/CSS assets, `GET /health` (`200`), `POST /api/v1/add` (`200`), `POST /api/v1/sqrt` (`200`), and `POST /api/v1/divide` by zero (`422`), then stopped and removed the smoke container. Updated `PLAN.md` to clear the blocker and mark Phase 7 complete.


---

## Entry #10 — 2026-12-11

### Prompt
> go for it

### Summary
Completed Phase 8 (README): wrote `README.md` documenting project structure, prerequisites, Docker and two-terminal local setup/run instructions, full REST API reference with verified `curl` examples (success, `400`, and `422` cases), backend/frontend test and coverage commands with observed coverage metrics, design decisions/assumptions, and links to `PROMPTS.md` and `PLAN.md`.


---

## Entry #11 — 2026-12-11

### Prompt
> ok go ahead for phase 9

### Summary
Completed Phase 9 (Final Review): re-ran full backend tests (`100.0%` coverage on `internal/calculator` and `internal/httpapi`), frontend typecheck/build (`tsc --noEmit && vite build`), and frontend test/coverage suite (`32/32` passing, `93.05%` statement coverage), with the Docker build context unchanged since Phase 7's verified `21.5MB` build and smoke test. Cleaned up temporary coverage artifacts (`backend/coverage.out`, `frontend/coverage/`), audited requirements traceability and deliverables 1–5, updated `PLAN.md`, and prepared the clean Git repository commit.
