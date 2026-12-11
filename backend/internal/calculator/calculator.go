// Package calculator implements pure arithmetic operations and domain validation.
package calculator

import (
	"errors"
	"math"
)

var (
	ErrInvalidNumber  = errors.New("input must be a finite number")
	ErrDivisionByZero = errors.New("division by zero is not allowed")
	ErrNegativeSqrt   = errors.New("square root of a negative number is not allowed")
	ErrDomainError    = errors.New("operation is undefined for the given inputs")
	ErrOverflow       = errors.New("calculation result overflowed")
)

func Add(a, b float64) (float64, error) {
	if !isFinite(a) || !isFinite(b) {
		return 0, ErrInvalidNumber
	}
	return finish(a + b)
}

func Subtract(a, b float64) (float64, error) {
	if !isFinite(a) || !isFinite(b) {
		return 0, ErrInvalidNumber
	}
	return finish(a - b)
}

func Multiply(a, b float64) (float64, error) {
	if !isFinite(a) || !isFinite(b) {
		return 0, ErrInvalidNumber
	}
	return finish(a * b)
}

func Divide(a, b float64) (float64, error) {
	if !isFinite(a) || !isFinite(b) {
		return 0, ErrInvalidNumber
	}
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return finish(a / b)
}

func Power(a, b float64) (float64, error) {
	if !isFinite(a) || !isFinite(b) {
		return 0, ErrInvalidNumber
	}
	if a == 0 && b < 0 {
		return 0, ErrDomainError
	}
	res := math.Pow(a, b)
	if math.IsNaN(res) {
		return 0, ErrDomainError
	}
	return finish(res)
}

func Sqrt(value float64) (float64, error) {
	if !isFinite(value) {
		return 0, ErrInvalidNumber
	}
	if value < 0 {
		return 0, ErrNegativeSqrt
	}
	return finish(math.Sqrt(value))
}

func Percent(value float64) (float64, error) {
	if !isFinite(value) {
		return 0, ErrInvalidNumber
	}
	return finish(value / 100)
}

func isFinite(v float64) bool {
	return !math.IsNaN(v) && !math.IsInf(v, 0)
}

func finish(v float64) (float64, error) {
	if !isFinite(v) {
		return 0, ErrOverflow
	}
	if v == 0 {
		return 0, nil // normalize IEEE 754 -0 to 0
	}
	return v, nil
}
