package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"

	"calculator/internal/calculator"
)

// apiError is an error as it is reported to the client.
type apiError struct {
	status  int
	code    string
	message string
}

type errorResponse struct {
	Error errorBody `json:"error"`
}

type errorBody struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

func writeError(w http.ResponseWriter, e *apiError) {
	writeJSON(w, e.status, errorResponse{Error: errorBody{Code: e.code, Message: e.message}})
}

func badRequest(code, message string) *apiError {
	return &apiError{status: http.StatusBadRequest, code: code, message: message}
}

// decodeError turns an error from decoding the request body into a client error.
func decodeError(err error) *apiError {
	var (
		syntaxErr   *json.SyntaxError
		typeErr     *json.UnmarshalTypeError
		maxBytesErr *http.MaxBytesError
	)
	switch {
	case errors.Is(err, io.EOF):
		return badRequest("invalid_json", "request body is empty")
	case errors.As(err, &maxBytesErr):
		return &apiError{
			status:  http.StatusRequestEntityTooLarge,
			code:    "request_too_large",
			message: fmt.Sprintf("request body must not exceed %d bytes", maxBytesErr.Limit),
		}
	case errors.As(err, &syntaxErr), errors.Is(err, io.ErrUnexpectedEOF):
		return badRequest("invalid_json", "request body is not valid JSON")
	case errors.As(err, &typeErr):
		if typeErr.Field == "" {
			return badRequest("invalid_json", "request body must be a JSON object")
		}
		// A number that does not fit in a float64 (e.g. 1e400) is reported
		// with a Value of "number ...".
		if strings.HasPrefix(typeErr.Value, "number") {
			return badRequest("invalid_operand", fmt.Sprintf("operand %q is out of range", typeErr.Field))
		}
		return badRequest("invalid_operand", fmt.Sprintf("operand %q must be a number", typeErr.Field))
	case strings.HasPrefix(err.Error(), "json: unknown field "):
		// encoding/json has no typed error for unknown fields.
		field := strings.TrimPrefix(err.Error(), "json: unknown field ")
		return badRequest("invalid_json", "unknown field "+field)
	default:
		return badRequest("invalid_json", "request body could not be read")
	}
}

// calculationError turns an error from the calculator into a client error.
func calculationError(err error) *apiError {
	switch {
	case errors.Is(err, calculator.ErrDivisionByZero):
		return unprocessable("division_by_zero", "division by zero is not allowed")
	case errors.Is(err, calculator.ErrNegativeSquareRoot):
		return unprocessable("negative_square_root", "cannot take the square root of a negative number")
	case errors.Is(err, calculator.ErrResultOutOfRange):
		return unprocessable("result_out_of_range", "result is too large to represent")
	case errors.Is(err, calculator.ErrUndefinedResult):
		return unprocessable("undefined_result", "result is not a real number")
	case errors.Is(err, calculator.ErrInvalidOperand):
		return badRequest("invalid_operand", "operands must be finite numbers")
	default:
		slog.Error("unexpected calculation error", "err", err)
		return &apiError{status: http.StatusInternalServerError, code: "internal_error", message: "internal server error"}
	}
}

func unprocessable(code, message string) *apiError {
	return &apiError{status: http.StatusUnprocessableEntity, code: code, message: message}
}
