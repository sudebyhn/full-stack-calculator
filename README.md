# Full-Stack Calculator

A calculator with a React + TypeScript frontend and a Go REST API. The frontend
never computes anything itself: every operation is sent to the backend, which
validates the input and returns the result as JSON.

Operations: addition, subtraction, multiplication, division, exponentiation,
square root and percentage.

## Project structure

```
backend/                Go REST API (standard library only)
  cmd/server/           entry point: configuration, static files, graceful shutdown
  internal/calculator/  the operations, with no knowledge of HTTP
  internal/api/         HTTP handlers, input validation, JSON errors
  coverage/             coverage report (coverage.txt, coverage.html)
frontend/               React + TypeScript app (Vite)
  src/api/              API client
  src/calculator/       keypad logic, number formatting, React hook
  src/components/       Display and Keypad
  coverage/             coverage report (coverage.txt, index.html)
Dockerfile              one image that serves the API and the frontend
.github/workflows/      CI: tests, Docker build and smoke test
PROMPTS.md              the prompts used to build this project
```

## Requirements

- Go 1.27 or newer
- Node.js 24.15+ or 26+ (22.22+ also works), with npm
- Docker (optional, only for the container)

## Running locally

Start the backend and the frontend in two terminals.

**Backend** (listens on http://localhost:8080):

```sh
cd backend
go run ./cmd/server
```

**Frontend** (development server on http://localhost:5173):

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The Vite development server forwards `/api`
requests to the backend on port 8080, so the backend must be running.

**Both from the Go server, without Docker** (as in production):

```sh
cd frontend && npm ci && npm run build && cd ..
cd backend
STATIC_DIR=../frontend/dist go run ./cmd/server
```

On Windows PowerShell, set the variable with `$env:STATIC_DIR="..\frontend\dist"`
before `go run ./cmd/server`. Then open http://localhost:8080.

Configuration is read from environment variables:

| Variable     | Default | Meaning                                                     |
| ------------ | ------- | ----------------------------------------------------------- |
| `PORT`       | `8080`  | Port the server listens on                                  |
| `STATIC_DIR` | (empty) | Directory of the built frontend; empty serves only the API  |

## Running with Docker

```sh
docker build -t calculator .
docker run --rm -p 8080:8080 calculator
```

Open http://localhost:8080. The image builds the frontend, builds the Go server
and runs it as a non-root user; it has a health check on `/healthz`.

## API

| Method | Path                     | Description                          |
| ------ | ------------------------ | ------------------------------------ |
| POST   | `/api/v1/{operation}`    | Run an operation                     |
| GET    | `/api/v1/operations`     | List operations and their operands   |
| GET    | `/healthz`               | Health check                         |

| Operation  | Body             | Result     |
| ---------- | ---------------- | ---------- |
| `add`      | `{"a": 2, "b": 3}` | `a + b`  |
| `subtract` | `{"a": 2, "b": 3}` | `a - b`  |
| `multiply` | `{"a": 2, "b": 3}` | `a × b`  |
| `divide`   | `{"a": 2, "b": 3}` | `a ÷ b`  |
| `power`    | `{"a": 2, "b": 3}` | `a ^ b`  |
| `sqrt`     | `{"a": 16}`        | `√a`     |
| `percent`  | `{"a": 25}`        | `a / 100` |

### Examples

```sh
$ curl -X POST localhost:8080/api/v1/divide -H 'Content-Type: application/json' -d '{"a": 12, "b": 4}'
{"result":3}

$ curl -X POST localhost:8080/api/v1/percent -H 'Content-Type: application/json' -d '{"a": 25}'
{"result":0.25}

$ curl -X POST localhost:8080/api/v1/divide -H 'Content-Type: application/json' -d '{"a": 1, "b": 0}'
{"error":{"code":"division_by_zero","message":"division by zero is not allowed"}}

$ curl -X POST localhost:8080/api/v1/sqrt -H 'Content-Type: application/json' -d '{"a": 4, "b": 1}'
{"error":{"code":"unexpected_operand","message":"operation \"sqrt\" takes a single operand; remove \"b\""}}

$ curl localhost:8080/api/v1/operations
{"operations":[{"name":"add","operands":2},{"name":"subtract","operands":2},...]}
```

On Windows PowerShell use `curl.exe` and escape the inner quotes, or use Git Bash.

### Errors

Every API error, including unknown `/api/...` paths and wrong methods, has the same shape:

```json
{ "error": { "code": "division_by_zero", "message": "division by zero is not allowed" } }
```

| Status | Code                   | When                                                         |
| ------ | ---------------------- | ------------------------------------------------------------ |
| 400    | `invalid_json`         | Empty body, malformed JSON, not an object, unknown field     |
| 400    | `invalid_operand`      | An operand is not a number, or does not fit in a float64     |
| 400    | `missing_operand`      | `a`, or `b` for a two-operand operation, is missing or null  |
| 400    | `unexpected_operand`   | `b` is sent to `sqrt` or `percent`                           |
| 404    | `unknown_operation`    | The operation does not exist                                 |
| 404    | `not_found`            | No endpoint at that path                                     |
| 405    | `method_not_allowed`   | Wrong HTTP method (the `Allow` header names the right one)   |
| 413    | `request_too_large`    | Body larger than 4 KB                                        |
| 422    | `division_by_zero`     | Division by zero, or 0 raised to a negative power            |
| 422    | `negative_square_root` | Square root of a negative number                             |
| 422    | `result_out_of_range`  | The result is too large for a float64                        |
| 422    | `undefined_result`     | The result is not a real number, e.g. `(-8) ^ 0.5`           |

## Tests and coverage

**Backend:**

```sh
cd backend
go test ./...
go test ./... -coverprofile=coverage/coverage.out
go tool cover -func=coverage/coverage.out > coverage/coverage.txt
go tool cover -html=coverage/coverage.out -o coverage/coverage.html
```

**Frontend:**

```sh
cd frontend
npm test
npm run coverage   # writes coverage/coverage.txt and coverage/index.html
```

The reports are committed in `backend/coverage/` and `frontend/coverage/`.

| Backend package       | Statements |
| --------------------- | ---------- |
| `internal/calculator` | 100%       |
| `internal/api`        | 98.8%      |
| `cmd/server`          | 21.9%      |
| **Total**             | **82.2%**  |

| Frontend (85 tests)   | Statements | Branches | Functions | Lines |
| --------------------- | ---------- | -------- | --------- | ----- |
| **All files**         | 100%       | 100%     | 100%      | 100%  |

In `cmd/server` only the router is unit tested. `main` and `run` start a real
server and wait for a signal; testing them would add more complexity than it
removes risk, so they are covered by running the server and by the container
smoke test in CI. The one untested line in `internal/api` handles a failure
while writing a response to a client that has gone away.

GitHub Actions runs on every push and pull request: `gofmt`, `go vet` and the Go tests with the
race detector; lint, tests with coverage and a production build for the
frontend; then it builds the Docker image, starts it and checks a few requests.

## Design decisions

- **The backend does all arithmetic.** The frontend only edits the number being
  typed: digits, decimal point, backspace and the sign key (±).
- **Layers that can be tested alone.** `internal/calculator` is plain Go with no
  HTTP. Each operation is defined once, with its operand count; the handler and
  `GET /api/v1/operations` both read from that list. In the frontend, the keypad
  logic is a pure reducer, and the API client is passed into the React hook so
  tests can replace it.
- **One endpoint per operation, one shared handler.** `POST /api/v1/{operation}`
  keeps the URLs readable while validation and error formatting live in one
  place. Routing uses the standard `net/http` `ServeMux`; no dependencies.
- **Strict input.** Operands are decoded as pointers, so a missing operand is
  not mistaken for 0. Unknown fields, extra data after the object, wrong types
  and oversized bodies are rejected. Results that would be `Inf` or `NaN` are
  errors, because JSON cannot carry them.
- **400 vs 422.** 400 means the request itself is wrong; 422 means it is well
  formed but cannot be calculated.
- **Same origin in development and production.** In development Vite proxies
  `/api` to the Go server; in production the Go server serves the frontend. The
  frontend always calls relative `/api/...` URLs, so no CORS handling is needed.
- **One container.** A multi-stage Dockerfile builds the frontend and the Go
  binary and copies both into a small Alpine image.

## Assumptions

- Numbers are IEEE 754 `float64`. The API returns raw results (`0.1 + 0.2` is
  `0.30000000000000004`); the frontend rounds them to 12 significant digits for
  display and uses exponent notation from 10^12 up.
- Percentage works on one number, like a pocket calculator: `25%` = `0.25`. So
  `50 + 10 % =` is `50 + 0.1`.
- The calculator evaluates left to right, without operator precedence or
  parentheses: `12 + 3 × 2 =` is `30`. Pressing an operator after a complete
  operation calculates it first and chains the result.
- `=` does nothing until a second operand is entered. After an error the typed
  number is kept, so it can be corrected; the message disappears on the next key.
- Typed numbers are limited to 15 digits.
- No data is stored, so there is no database.
- The API is meant to be called from the same origin; it sends no CORS headers.

## Prompts

All prompts used while building this project are in [PROMPTS.md](PROMPTS.md).
