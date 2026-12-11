package calculator

import (
	"errors"
	"math"
	"testing"
)

func TestBinaryOperations(t *testing.T) {
	negZero := math.Copysign(0, -1)

	tests := []struct {
		name    string
		op      func(a, b float64) (float64, error)
		a, b    float64
		want    float64
		wantErr error
		approx  bool
	}{
		// Add
		{name: "add positive integers", op: Add, a: 10, b: 5, want: 15},
		{name: "add negative and positive", op: Add, a: -7, b: 3, want: -4},
		{name: "add two negatives", op: Add, a: -2.5, b: -3.5, want: -6},
		{name: "add cancelling to zero", op: Add, a: 5, b: -5, want: 0},
		{name: "add negative zeros normalizes sign", op: Add, a: negZero, b: negZero, want: 0},
		{name: "add decimals", op: Add, a: 0.1, b: 0.2, want: 0.3, approx: true},
		{name: "add positive overflow", op: Add, a: math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrOverflow},
		{name: "add negative overflow", op: Add, a: -math.MaxFloat64, b: -math.MaxFloat64, wantErr: ErrOverflow},
		{name: "add NaN first operand", op: Add, a: math.NaN(), b: 1, wantErr: ErrInvalidNumber},
		{name: "add +Inf second operand", op: Add, a: 1, b: math.Inf(1), wantErr: ErrInvalidNumber},

		// Subtract
		{name: "subtract positive result", op: Subtract, a: 10, b: 5, want: 5},
		{name: "subtract negative result", op: Subtract, a: 3, b: 10, want: -7},
		{name: "subtract negative operand", op: Subtract, a: 5, b: -3, want: 8},
		{name: "subtract equal decimals to zero", op: Subtract, a: 4.2, b: 4.2, want: 0},
		{name: "subtract negative zero normalizes sign", op: Subtract, a: negZero, b: 0, want: 0},
		{name: "subtract overflow", op: Subtract, a: math.MaxFloat64, b: -math.MaxFloat64, wantErr: ErrOverflow},
		{name: "subtract -Inf first operand", op: Subtract, a: math.Inf(-1), b: 1, wantErr: ErrInvalidNumber},
		{name: "subtract NaN second operand", op: Subtract, a: 1, b: math.NaN(), wantErr: ErrInvalidNumber},

		// Multiply
		{name: "multiply positive integers", op: Multiply, a: 6, b: 7, want: 42},
		{name: "multiply negative by positive", op: Multiply, a: -6, b: 7, want: -42},
		{name: "multiply two negatives", op: Multiply, a: -6, b: -7, want: 42},
		{name: "multiply decimals", op: Multiply, a: 2.5, b: 4.2, want: 10.5, approx: true},
		{name: "multiply negative by zero normalizes -0", op: Multiply, a: -5, b: 0, want: 0},
		{name: "multiply zero by negative normalizes -0", op: Multiply, a: 0, b: -5, want: 0},
		{name: "multiply underflow to zero", op: Multiply, a: 1e-200, b: 1e-200, want: 0},
		{name: "multiply positive overflow", op: Multiply, a: 1e200, b: 1e200, wantErr: ErrOverflow},
		{name: "multiply negative overflow", op: Multiply, a: -1e200, b: 1e200, wantErr: ErrOverflow},
		{name: "multiply NaN input", op: Multiply, a: math.NaN(), b: 2, wantErr: ErrInvalidNumber},
		{name: "multiply Inf input", op: Multiply, a: 2, b: math.Inf(1), wantErr: ErrInvalidNumber},

		// Divide
		{name: "divide exact", op: Divide, a: 10, b: 2, want: 5},
		{name: "divide fractional", op: Divide, a: 10, b: 4, want: 2.5},
		{name: "divide negative divisor", op: Divide, a: 10, b: -2, want: -5},
		{name: "divide two negatives", op: Divide, a: -10, b: -2, want: 5},
		{name: "divide zero by negative normalizes -0", op: Divide, a: 0, b: -5, want: 0},
		{name: "divide by zero", op: Divide, a: 10, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide zero by zero", op: Divide, a: 0, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide by negative zero", op: Divide, a: 10, b: negZero, wantErr: ErrDivisionByZero},
		{name: "divide overflow", op: Divide, a: math.MaxFloat64, b: 0.5, wantErr: ErrOverflow},
		{name: "divide NaN input", op: Divide, a: math.NaN(), b: 2, wantErr: ErrInvalidNumber},
		{name: "divide Inf input", op: Divide, a: 2, b: math.Inf(-1), wantErr: ErrInvalidNumber},

		// Power
		{name: "power positive integer", op: Power, a: 2, b: 8, want: 256},
		{name: "power exponent zero", op: Power, a: 5, b: 0, want: 1},
		{name: "power zero to zero follows IEEE 754", op: Power, a: 0, b: 0, want: 1},
		{name: "power zero to positive", op: Power, a: 0, b: 5, want: 0},
		{name: "power negative exponent", op: Power, a: 2, b: -3, want: 0.125},
		{name: "power fractional exponent positive base", op: Power, a: 9, b: 0.5, want: 3},
		{name: "power negative base odd integer", op: Power, a: -2, b: 3, want: -8},
		{name: "power negative base even integer", op: Power, a: -2, b: 4, want: 16},
		{name: "power negative base negative integer", op: Power, a: -2, b: -2, want: 0.25},
		{name: "power negative zero odd exponent normalizes -0", op: Power, a: negZero, b: 3, want: 0},
		{name: "power zero to negative exponent", op: Power, a: 0, b: -1, wantErr: ErrDomainError},
		{name: "power zero to negative fraction", op: Power, a: 0, b: -0.5, wantErr: ErrDomainError},
		{name: "power negative base fractional exponent", op: Power, a: -2, b: 0.5, wantErr: ErrDomainError},
		{name: "power negative base float cube root approximation", op: Power, a: -8, b: 1.0 / 3.0, wantErr: ErrDomainError},
		{name: "power overflow", op: Power, a: 10, b: 400, wantErr: ErrOverflow},
		{name: "power negative overflow", op: Power, a: -2, b: 1025, wantErr: ErrOverflow},
		{name: "power NaN base", op: Power, a: math.NaN(), b: 2, wantErr: ErrInvalidNumber},
		{name: "power Inf exponent", op: Power, a: 2, b: math.Inf(1), wantErr: ErrInvalidNumber},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := tc.op(tc.a, tc.b)
			if tc.wantErr != nil {
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("err = %v, want %v (got=%v)", err, tc.wantErr, got)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if tc.want == 0 && math.Signbit(got) {
				t.Fatalf("got -0, want normalized +0")
			}
			if tc.approx {
				if math.Abs(got-tc.want) > 1e-12 {
					t.Fatalf("got = %.17g, want ≈ %.17g", got, tc.want)
				}
			} else if got != tc.want {
				t.Fatalf("got = %.17g, want %.17g", got, tc.want)
			}
		})
	}
}

func TestUnaryOperations(t *testing.T) {
	negZero := math.Copysign(0, -1)

	tests := []struct {
		name    string
		op      func(v float64) (float64, error)
		value   float64
		want    float64
		wantErr error
	}{
		// Sqrt
		{name: "sqrt perfect square", op: Sqrt, value: 9, want: 3},
		{name: "sqrt zero", op: Sqrt, value: 0, want: 0},
		{name: "sqrt negative zero normalizes sign", op: Sqrt, value: negZero, want: 0},
		{name: "sqrt decimal", op: Sqrt, value: 0.25, want: 0.5},
		{name: "sqrt irrational", op: Sqrt, value: 2, want: math.Sqrt2},
		{name: "sqrt large number", op: Sqrt, value: 1e16, want: 1e8},
		{name: "sqrt negative integer", op: Sqrt, value: -1, wantErr: ErrNegativeSqrt},
		{name: "sqrt tiny negative", op: Sqrt, value: -1e-12, wantErr: ErrNegativeSqrt},
		{name: "sqrt NaN", op: Sqrt, value: math.NaN(), wantErr: ErrInvalidNumber},
		{name: "sqrt +Inf", op: Sqrt, value: math.Inf(1), wantErr: ErrInvalidNumber},
		{name: "sqrt -Inf", op: Sqrt, value: math.Inf(-1), wantErr: ErrInvalidNumber},

		// Percent
		{name: "percent 50", op: Percent, value: 50, want: 0.5},
		{name: "percent 100", op: Percent, value: 100, want: 1},
		{name: "percent decimal", op: Percent, value: 12.5, want: 0.125},
		{name: "percent zero", op: Percent, value: 0, want: 0},
		{name: "percent negative zero normalizes sign", op: Percent, value: negZero, want: 0},
		{name: "percent negative", op: Percent, value: -25, want: -0.25},
		{name: "percent NaN", op: Percent, value: math.NaN(), wantErr: ErrInvalidNumber},
		{name: "percent +Inf", op: Percent, value: math.Inf(1), wantErr: ErrInvalidNumber},
		{name: "percent -Inf", op: Percent, value: math.Inf(-1), wantErr: ErrInvalidNumber},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := tc.op(tc.value)
			if tc.wantErr != nil {
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("err = %v, want %v (got=%v)", err, tc.wantErr, got)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if tc.want == 0 && math.Signbit(got) {
				t.Fatalf("got -0, want normalized +0")
			}
			if got != tc.want {
				t.Fatalf("got = %.17g, want %.17g", got, tc.want)
			}
		})
	}
}
