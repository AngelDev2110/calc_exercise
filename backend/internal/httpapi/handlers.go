// Package httpapi exposes the calculator REST API over HTTP.
package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"

	"calc-exercise/backend/internal/calculator"
)

const maxBodyBytes = 1024

type binaryRequest struct {
	A *float64 `json:"a"`
	B *float64 `json:"b"`
}

type unaryRequest struct {
	Value *float64 `json:"value"`
}

type calcResponse struct {
	Operation string  `json:"operation"`
	Result    float64 `json:"result"`
}

type errorBody struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type errorResponse struct {
	Error errorBody `json:"error"`
}

type healthResponse struct {
	Status string `json:"status"`
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, healthResponse{Status: "ok"})
}

func handleBinary(op string, fn func(a, b float64) (float64, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req binaryRequest
		if !decodeJSON(w, r, &req) {
			return
		}
		if req.A == nil {
			writeError(w, http.StatusBadRequest, "MISSING_FIELD", "missing required field: a")
			return
		}
		if req.B == nil {
			writeError(w, http.StatusBadRequest, "MISSING_FIELD", "missing required field: b")
			return
		}
		res, err := fn(*req.A, *req.B)
		if err != nil {
			writeCalcError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, calcResponse{Operation: op, Result: res})
	}
}

func handleUnary(op string, fn func(value float64) (float64, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req unaryRequest
		if !decodeJSON(w, r, &req) {
			return
		}
		if req.Value == nil {
			writeError(w, http.StatusBadRequest, "MISSING_FIELD", "missing required field: value")
			return
		}
		res, err := fn(*req.Value)
		if err != nil {
			writeCalcError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, calcResponse{Operation: op, Result: res})
	}
}

func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	if r.Body == nil {
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "request body must not be empty")
		return false
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)

	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	if err := dec.Decode(dst); err != nil {
		writeDecodeError(w, err)
		return false
	}

	// Reject any trailing tokens after the first JSON value.
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			writeError(w, http.StatusRequestEntityTooLarge, "BODY_TOO_LARGE", fmt.Sprintf("request body must not exceed %d bytes", maxBodyBytes))
			return false
		}
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "request body must contain a single JSON object")
		return false
	}
	return true
}

func writeDecodeError(w http.ResponseWriter, err error) {
	var maxBytesErr *http.MaxBytesError
	if errors.As(err, &maxBytesErr) {
		writeError(w, http.StatusRequestEntityTooLarge, "BODY_TOO_LARGE", fmt.Sprintf("request body must not exceed %d bytes", maxBodyBytes))
		return
	}
	if errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "INVALID_JSON", "request body must not be empty")
		return
	}
	writeError(w, http.StatusBadRequest, "INVALID_JSON", "invalid JSON payload")
}

func writeCalcError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, calculator.ErrInvalidNumber):
		writeError(w, http.StatusBadRequest, "INVALID_NUMBER", err.Error())
	case errors.Is(err, calculator.ErrDivisionByZero):
		writeError(w, http.StatusUnprocessableEntity, "DIVISION_BY_ZERO", err.Error())
	case errors.Is(err, calculator.ErrNegativeSqrt):
		writeError(w, http.StatusUnprocessableEntity, "NEGATIVE_SQRT", err.Error())
	case errors.Is(err, calculator.ErrDomainError):
		writeError(w, http.StatusUnprocessableEntity, "DOMAIN_ERROR", err.Error())
	case errors.Is(err, calculator.ErrOverflow):
		writeError(w, http.StatusUnprocessableEntity, "OVERFLOW", err.Error())
	default:
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "internal server error")
	}
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, errorResponse{
		Error: errorBody{
			Code:    code,
			Message: message,
		},
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
