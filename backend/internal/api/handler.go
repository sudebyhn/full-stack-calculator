// Package api exposes the calculator over a JSON REST API.
package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"

	"calculator/internal/calculator"
)

// maxBodyBytes limits request bodies; a valid request is far smaller.
const maxBodyBytes = 4 << 10

type operandsRequest struct {
	// Pointers distinguish a missing operand from an explicit 0.
	A *float64 `json:"a"`
	B *float64 `json:"b"`
}

type resultResponse struct {
	Result float64 `json:"result"`
}

type operationInfo struct {
	Name     string `json:"name"`
	Operands int    `json:"operands"`
}

type operationsResponse struct {
	Operations []operationInfo `json:"operations"`
}

type healthResponse struct {
	Status string `json:"status"`
}

// NewHandler returns the HTTP handler for the API and the health check.
//
// Routes are registered without a method so that every handler can answer a
// wrong method or an unknown path with the same JSON error format; the
// ServeMux defaults would reply in plain text.
func NewHandler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", handleHealth)
	mux.HandleFunc("/api/v1/operations", handleOperations)
	mux.HandleFunc("/api/v1/{operation}", handleCalculate)
	mux.HandleFunc("/api/", handleNotFound)
	return mux
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	if !requireMethod(w, r, http.MethodGet) {
		return
	}
	writeJSON(w, http.StatusOK, healthResponse{Status: "ok"})
}

func handleOperations(w http.ResponseWriter, r *http.Request) {
	if !requireMethod(w, r, http.MethodGet) {
		return
	}
	ops := calculator.Operations()
	resp := operationsResponse{Operations: make([]operationInfo, 0, len(ops))}
	for _, op := range ops {
		resp.Operations = append(resp.Operations, operationInfo{Name: op.Name, Operands: op.Operands})
	}
	writeJSON(w, http.StatusOK, resp)
}

func handleCalculate(w http.ResponseWriter, r *http.Request) {
	if !requireMethod(w, r, http.MethodPost) {
		return
	}

	name := r.PathValue("operation")
	op, ok := calculator.Lookup(name)
	if !ok {
		writeError(w, &apiError{
			status:  http.StatusNotFound,
			code:    "unknown_operation",
			message: fmt.Sprintf("unknown operation %q", name),
		})
		return
	}

	operands, apiErr := decodeOperands(w, r, op)
	if apiErr != nil {
		writeError(w, apiErr)
		return
	}

	result, err := op.Apply(operands...)
	if err != nil {
		writeError(w, calculationError(err))
		return
	}
	writeJSON(w, http.StatusOK, resultResponse{Result: result})
}

func handleNotFound(w http.ResponseWriter, r *http.Request) {
	writeError(w, &apiError{
		status:  http.StatusNotFound,
		code:    "not_found",
		message: fmt.Sprintf("no endpoint at %s", r.URL.Path),
	})
}

// decodeOperands reads the JSON body and checks that it holds exactly the
// operands op needs.
func decodeOperands(w http.ResponseWriter, r *http.Request, op calculator.Operation) ([]float64, *apiError) {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var req operandsRequest
	if err := dec.Decode(&req); err != nil {
		return nil, decodeError(err)
	}
	if _, err := dec.Token(); !errors.Is(err, io.EOF) {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			return nil, decodeError(err)
		}
		return nil, badRequest("invalid_json", "request body must contain a single JSON object")
	}

	if req.A == nil {
		return nil, badRequest("missing_operand", `operand "a" is required`)
	}
	if op.Operands == 1 {
		if req.B != nil {
			return nil, badRequest("unexpected_operand",
				fmt.Sprintf(`operation %q takes a single operand; remove "b"`, op.Name))
		}
		return []float64{*req.A}, nil
	}
	if req.B == nil {
		return nil, badRequest("missing_operand", `operand "b" is required`)
	}
	return []float64{*req.A, *req.B}, nil
}

// requireMethod answers 405 and returns false unless r uses method.
func requireMethod(w http.ResponseWriter, r *http.Request, method string) bool {
	if r.Method == method {
		return true
	}
	w.Header().Set("Allow", method)
	writeError(w, &apiError{
		status:  http.StatusMethodNotAllowed,
		code:    "method_not_allowed",
		message: fmt.Sprintf("method %s is not allowed; use %s", r.Method, method),
	})
	return false
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("writing response", "err", err)
	}
}
