package calculator

import (
	"errors"
	"math"
	"slices"
	"testing"
)

func TestApply(t *testing.T) {
	tests := []struct {
		name     string
		op       string
		operands []float64
		want     float64
		wantErr  error
	}{
		// add
		{name: "add integers", op: "add", operands: []float64{2, 3}, want: 5},
		{name: "add negatives", op: "add", operands: []float64{-2.5, -0.5}, want: -3},
		{name: "add keeps raw float result", op: "add", operands: []float64{0.1, 0.2}, want: 0.30000000000000004},
		{name: "add overflow", op: "add", operands: []float64{math.MaxFloat64, math.MaxFloat64}, wantErr: ErrResultOutOfRange},

		// subtract
		{name: "subtract", op: "subtract", operands: []float64{10, 4}, want: 6},
		{name: "subtract to negative", op: "subtract", operands: []float64{4, 10}, want: -6},

		// multiply
		{name: "multiply", op: "multiply", operands: []float64{3, -4}, want: -12},
		{name: "multiply negative zero is normalized", op: "multiply", operands: []float64{-5, 0}, want: 0},
		{name: "multiply overflow", op: "multiply", operands: []float64{1e200, 1e200}, wantErr: ErrResultOutOfRange},

		// divide
		{name: "divide", op: "divide", operands: []float64{12, 4}, want: 3},
		{name: "divide fraction", op: "divide", operands: []float64{1, 4}, want: 0.25},
		{name: "divide zero by number", op: "divide", operands: []float64{0, 5}, want: 0},
		{name: "divide by zero", op: "divide", operands: []float64{1, 0}, wantErr: ErrDivisionByZero},
		{name: "divide zero by zero", op: "divide", operands: []float64{0, 0}, wantErr: ErrDivisionByZero},
		{name: "divide overflow", op: "divide", operands: []float64{1e308, 1e-308}, wantErr: ErrResultOutOfRange},

		// power
		{name: "power", op: "power", operands: []float64{2, 10}, want: 1024},
		{name: "power zero exponent", op: "power", operands: []float64{5, 0}, want: 1},
		{name: "power negative exponent", op: "power", operands: []float64{2, -2}, want: 0.25},
		{name: "power fractional exponent", op: "power", operands: []float64{9, 0.5}, want: 3},
		{name: "power negative base integer exponent", op: "power", operands: []float64{-2, 3}, want: -8},
		{name: "power zero to zero", op: "power", operands: []float64{0, 0}, want: 1},
		{name: "power zero to negative", op: "power", operands: []float64{0, -1}, wantErr: ErrDivisionByZero},
		{name: "power negative base fractional exponent", op: "power", operands: []float64{-8, 1.0 / 3}, wantErr: ErrUndefinedResult},
		{name: "power overflow", op: "power", operands: []float64{10, 400}, wantErr: ErrResultOutOfRange},

		// sqrt
		{name: "sqrt", op: "sqrt", operands: []float64{16}, want: 4},
		{name: "sqrt of zero", op: "sqrt", operands: []float64{0}, want: 0},
		{name: "sqrt of negative zero", op: "sqrt", operands: []float64{math.Copysign(0, -1)}, want: 0},
		{name: "sqrt of fraction", op: "sqrt", operands: []float64{0.25}, want: 0.5},
		{name: "sqrt of negative", op: "sqrt", operands: []float64{-4}, wantErr: ErrNegativeSquareRoot},

		// percent
		{name: "percent", op: "percent", operands: []float64{25}, want: 0.25},
		{name: "percent of negative", op: "percent", operands: []float64{-50}, want: -0.5},
		{name: "percent above hundred", op: "percent", operands: []float64{150}, want: 1.5},

		// operand validation
		{name: "too few operands", op: "add", operands: []float64{1}, wantErr: ErrOperandCount},
		{name: "too many operands", op: "sqrt", operands: []float64{1, 2}, wantErr: ErrOperandCount},
		{name: "NaN operand", op: "add", operands: []float64{math.NaN(), 1}, wantErr: ErrInvalidOperand},
		{name: "infinite operand", op: "sqrt", operands: []float64{math.Inf(1)}, wantErr: ErrInvalidOperand},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			op, ok := Lookup(tt.op)
			if !ok {
				t.Fatalf("Lookup(%q) found nothing", tt.op)
			}

			got, err := op.Apply(tt.operands...)

			if tt.wantErr != nil {
				if !errors.Is(err, tt.wantErr) {
					t.Fatalf("Apply(%v) error = %v, want %v", tt.operands, err, tt.wantErr)
				}
				return
			}
			if err != nil {
				t.Fatalf("Apply(%v) unexpected error: %v", tt.operands, err)
			}
			if got != tt.want || math.Signbit(got) != math.Signbit(tt.want) {
				t.Errorf("Apply(%v) = %v, want %v", tt.operands, got, tt.want)
			}
		})
	}
}

func TestLookupUnknown(t *testing.T) {
	for _, name := range []string{"", "modulo", "Add", "ADD"} {
		if _, ok := Lookup(name); ok {
			t.Errorf("Lookup(%q) found an operation, want none", name)
		}
	}
}

func TestOperations(t *testing.T) {
	want := map[string]int{
		"add": 2, "subtract": 2, "multiply": 2, "divide": 2,
		"power": 2, "sqrt": 1, "percent": 1,
	}

	ops := Operations()
	if len(ops) != len(want) {
		t.Fatalf("Operations() returned %d operations, want %d", len(ops), len(want))
	}
	for _, op := range ops {
		if operands, ok := want[op.Name]; !ok || operands != op.Operands {
			t.Errorf("operation %q with %d operands, want %d", op.Name, op.Operands, operands)
		}
	}
}

func TestOperationsReturnsCopy(t *testing.T) {
	ops := Operations()
	ops[0].Name = "changed"

	if !slices.ContainsFunc(Operations(), func(op Operation) bool { return op.Name == "add" }) {
		t.Fatal("modifying the result of Operations changed the registry")
	}
}
