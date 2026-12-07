// Package calculator implements the arithmetic operations offered by the
// service. It knows nothing about HTTP, so it can be used and tested on its own.
package calculator

import (
	"errors"
	"fmt"
	"math"
	"slices"
)

// Errors returned by Operation.Apply. Callers match them with errors.Is.
var (
	ErrOperandCount       = errors.New("wrong number of operands")
	ErrInvalidOperand     = errors.New("operands must be finite numbers")
	ErrDivisionByZero     = errors.New("division by zero")
	ErrNegativeSquareRoot = errors.New("square root of a negative number")
	ErrResultOutOfRange   = errors.New("result is out of range")
	ErrUndefinedResult    = errors.New("result is not a real number")
)

// Operation is a named arithmetic operation with a fixed number of operands.
// Obtain operations with Lookup or Operations; the zero value is not usable.
type Operation struct {
	Name     string
	Operands int
	fn       func(x []float64) (float64, error)
}

// operations is the single source of truth for what the calculator supports.
// The order is the order in which Operations reports them.
var operations = []Operation{
	{Name: "add", Operands: 2, fn: func(x []float64) (float64, error) { return x[0] + x[1], nil }},
	{Name: "subtract", Operands: 2, fn: func(x []float64) (float64, error) { return x[0] - x[1], nil }},
	{Name: "multiply", Operands: 2, fn: func(x []float64) (float64, error) { return x[0] * x[1], nil }},
	{Name: "divide", Operands: 2, fn: divide},
	{Name: "power", Operands: 2, fn: power},
	{Name: "sqrt", Operands: 1, fn: squareRoot},
	{Name: "percent", Operands: 1, fn: func(x []float64) (float64, error) { return x[0] / 100, nil }},
}

// Operations returns all supported operations.
func Operations() []Operation {
	return slices.Clone(operations)
}

// Lookup returns the operation with the given name.
func Lookup(name string) (Operation, bool) {
	i := slices.IndexFunc(operations, func(op Operation) bool { return op.Name == name })
	if i < 0 {
		return Operation{}, false
	}
	return operations[i], true
}

// Apply runs the operation. It rejects a wrong operand count and non-finite
// operands, and reports results that cannot be represented as a finite
// float64 as errors instead of returning Inf or NaN.
func (op Operation) Apply(operands ...float64) (float64, error) {
	if len(operands) != op.Operands {
		return 0, fmt.Errorf("%w: %s takes %d, got %d", ErrOperandCount, op.Name, op.Operands, len(operands))
	}
	for _, x := range operands {
		if math.IsNaN(x) || math.IsInf(x, 0) {
			return 0, ErrInvalidOperand
		}
	}

	result, err := op.fn(operands)
	if err != nil {
		return 0, err
	}
	switch {
	case math.IsNaN(result):
		return 0, ErrUndefinedResult
	case math.IsInf(result, 0):
		return 0, ErrResultOutOfRange
	case result == 0:
		return 0, nil // normalize -0 to 0
	}
	return result, nil
}

func divide(x []float64) (float64, error) {
	if x[1] == 0 {
		return 0, ErrDivisionByZero
	}
	return x[0] / x[1], nil
}

func power(x []float64) (float64, error) {
	// 0 raised to a negative power is 1/0^n, so report it as division by zero
	// rather than letting math.Pow return +Inf.
	if x[0] == 0 && x[1] < 0 {
		return 0, ErrDivisionByZero
	}
	return math.Pow(x[0], x[1]), nil
}

func squareRoot(x []float64) (float64, error) {
	if x[0] < 0 {
		return 0, ErrNegativeSquareRoot
	}
	return math.Sqrt(x[0]), nil
}
