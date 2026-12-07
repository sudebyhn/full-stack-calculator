package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"calculator/internal/calculator"
)

// do sends a request to the API handler and returns the recorded response.
func do(t *testing.T, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	rec := httptest.NewRecorder()
	NewHandler().ServeHTTP(rec, req)

	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Errorf("Content-Type = %q, want application/json", ct)
	}
	return rec
}

// decode unmarshals the response body into a generic value for comparison.
func decode(t *testing.T, rec *httptest.ResponseRecorder) any {
	t.Helper()
	var v any
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
		t.Fatalf("response is not JSON: %v\nbody: %s", err, rec.Body)
	}
	return v
}

func TestCalculateSuccess(t *testing.T) {
	tests := []struct {
		path string
		body string
		want float64
	}{
		{"/api/v1/add", `{"a": 2, "b": 3}`, 5},
		{"/api/v1/subtract", `{"a": 10, "b": 4.5}`, 5.5},
		{"/api/v1/multiply", `{"a": -3, "b": 4}`, -12},
		{"/api/v1/divide", `{"a": 12, "b": 4}`, 3},
		{"/api/v1/divide", `{"a": 0, "b": 5}`, 0},
		{"/api/v1/power", `{"a": 2, "b": 10}`, 1024},
		{"/api/v1/sqrt", `{"a": 16}`, 4},
		{"/api/v1/percent", `{"a": 25}`, 0.25},
		{"/api/v1/add", `{"a": 0.1, "b": 0.2}`, 0.30000000000000004},
		{"/api/v1/add", `{"a": 1e2, "b": -1E1}`, 90},
		{"/api/v1/sqrt", `{"a": 9, "b": null}`, 3}, // null counts as not sent
	}

	for _, tt := range tests {
		t.Run(tt.path+" "+tt.body, func(t *testing.T) {
			rec := do(t, http.MethodPost, tt.path, tt.body)

			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, want 200; body: %s", rec.Code, rec.Body)
			}
			want := map[string]any{"result": tt.want}
			if got := decode(t, rec); !reflect.DeepEqual(got, want) {
				t.Errorf("body = %v, want %v", got, want)
			}
		})
	}
}

func TestCalculateErrors(t *testing.T) {
	tests := []struct {
		name       string
		method     string
		path       string
		body       string
		wantStatus int
		wantCode   string
	}{
		// routing
		{"unknown operation", "POST", "/api/v1/modulo", `{"a": 1, "b": 2}`, 404, "unknown_operation"},
		{"operation name is case sensitive", "POST", "/api/v1/ADD", `{"a": 1, "b": 2}`, 404, "unknown_operation"},
		{"wrong method", "GET", "/api/v1/add", ``, 405, "method_not_allowed"},
		{"extra path segment", "POST", "/api/v1/add/extra", `{"a": 1, "b": 2}`, 404, "not_found"},
		{"unknown api path", "GET", "/api/v2/add", ``, 404, "not_found"},

		// body format
		{"empty body", "POST", "/api/v1/add", ``, 400, "invalid_json"},
		{"malformed JSON", "POST", "/api/v1/add", `{"a": 1,`, 400, "invalid_json"},
		{"invalid syntax", "POST", "/api/v1/add", `{a: 1}`, 400, "invalid_json"},
		{"array instead of object", "POST", "/api/v1/add", `[1, 2]`, 400, "invalid_json"},
		{"number instead of object", "POST", "/api/v1/sqrt", `4`, 400, "invalid_json"},
		{"unknown field", "POST", "/api/v1/add", `{"a": 1, "b": 2, "c": 3}`, 400, "invalid_json"},
		{"two JSON objects", "POST", "/api/v1/add", `{"a": 1, "b": 2}{"a": 3}`, 400, "invalid_json"},
		{"trailing garbage", "POST", "/api/v1/add", `{"a": 1, "b": 2} x`, 400, "invalid_json"},
		{"body too large", "POST", "/api/v1/add", `{"a": 1, "b": 2` + strings.Repeat(" ", maxBodyBytes) + `}`, 413, "request_too_large"},
		{"body too large after the object", "POST", "/api/v1/add", `{"a": 1, "b": 2}` + strings.Repeat(" ", maxBodyBytes), 413, "request_too_large"},

		// operands
		{"null body", "POST", "/api/v1/add", `null`, 400, "missing_operand"},
		{"missing a", "POST", "/api/v1/add", `{"b": 2}`, 400, "missing_operand"},
		{"missing b", "POST", "/api/v1/add", `{"a": 1}`, 400, "missing_operand"},
		{"empty object", "POST", "/api/v1/sqrt", `{}`, 400, "missing_operand"},
		{"null operand", "POST", "/api/v1/divide", `{"a": 1, "b": null}`, 400, "missing_operand"},
		{"b sent to unary operation", "POST", "/api/v1/sqrt", `{"a": 4, "b": 2}`, 400, "unexpected_operand"},
		{"b of zero sent to unary operation", "POST", "/api/v1/percent", `{"a": 4, "b": 0}`, 400, "unexpected_operand"},
		{"string operand", "POST", "/api/v1/add", `{"a": "1", "b": 2}`, 400, "invalid_operand"},
		{"boolean operand", "POST", "/api/v1/add", `{"a": 1, "b": true}`, 400, "invalid_operand"},
		{"operand out of float64 range", "POST", "/api/v1/add", `{"a": 1e400, "b": 1}`, 400, "invalid_operand"},

		// math errors
		{"division by zero", "POST", "/api/v1/divide", `{"a": 1, "b": 0}`, 422, "division_by_zero"},
		{"zero to negative power", "POST", "/api/v1/power", `{"a": 0, "b": -2}`, 422, "division_by_zero"},
		{"square root of negative", "POST", "/api/v1/sqrt", `{"a": -9}`, 422, "negative_square_root"},
		{"result overflow", "POST", "/api/v1/multiply", `{"a": 1e300, "b": 1e300}`, 422, "result_out_of_range"},
		{"undefined result", "POST", "/api/v1/power", `{"a": -8, "b": 0.5}`, 422, "undefined_result"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := do(t, tt.method, tt.path, tt.body)

			if rec.Code != tt.wantStatus {
				t.Errorf("status = %d, want %d", rec.Code, tt.wantStatus)
			}
			var resp errorResponse
			if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
				t.Fatalf("response is not JSON: %v\nbody: %s", err, rec.Body)
			}
			if resp.Error.Code != tt.wantCode {
				t.Errorf("error code = %q, want %q", resp.Error.Code, tt.wantCode)
			}
			if resp.Error.Message == "" {
				t.Error("error message is empty")
			}
		})
	}
}

func TestMethodNotAllowedSetsAllowHeader(t *testing.T) {
	tests := []struct {
		method, path, allow string
	}{
		{"GET", "/api/v1/divide", "POST"},
		{"PUT", "/api/v1/divide", "POST"},
		{"POST", "/api/v1/operations", "GET"},
		{"DELETE", "/healthz", "GET"},
	}
	for _, tt := range tests {
		t.Run(tt.method+" "+tt.path, func(t *testing.T) {
			rec := do(t, tt.method, tt.path, ``)

			if rec.Code != http.StatusMethodNotAllowed {
				t.Errorf("status = %d, want 405", rec.Code)
			}
			if got := rec.Header().Get("Allow"); got != tt.allow {
				t.Errorf("Allow = %q, want %q", got, tt.allow)
			}
		})
	}
}

func TestOperations(t *testing.T) {
	rec := do(t, http.MethodGet, "/api/v1/operations", ``)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	var resp operationsResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("response is not JSON: %v", err)
	}
	ops := calculator.Operations()
	if len(resp.Operations) != len(ops) {
		t.Fatalf("got %d operations, want %d", len(resp.Operations), len(ops))
	}
	for i, op := range ops {
		want := operationInfo{Name: op.Name, Operands: op.Operands}
		if resp.Operations[i] != want {
			t.Errorf("operation %d = %+v, want %+v", i, resp.Operations[i], want)
		}
	}
}

func TestHealth(t *testing.T) {
	rec := do(t, http.MethodGet, "/healthz", ``)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	want := map[string]any{"status": "ok"}
	if got := decode(t, rec); !reflect.DeepEqual(got, want) {
		t.Errorf("body = %v, want %v", got, want)
	}
}

// Errors that cannot be produced through HTTP are mapped too; check them directly.
func TestDecodeErrorFallback(t *testing.T) {
	got := decodeError(errors.New("connection reset"))
	if got.status != http.StatusBadRequest || got.code != "invalid_json" {
		t.Errorf("decodeError = %d %q, want 400 \"invalid_json\"", got.status, got.code)
	}
}

func TestCalculationErrorFallbacks(t *testing.T) {
	tests := []struct {
		err        error
		wantStatus int
		wantCode   string
	}{
		{calculator.ErrInvalidOperand, http.StatusBadRequest, "invalid_operand"},
		{errors.New("something unexpected"), http.StatusInternalServerError, "internal_error"},
	}
	for _, tt := range tests {
		got := calculationError(tt.err)
		if got.status != tt.wantStatus || got.code != tt.wantCode {
			t.Errorf("calculationError(%v) = %d %q, want %d %q", tt.err, got.status, got.code, tt.wantStatus, tt.wantCode)
		}
	}
}
