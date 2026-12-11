interface DisplayProps {
  expression: string;
  value: string;
  error: string | null;
  isLoading: boolean;
}

export function Display({ expression, value, error, isLoading }: DisplayProps) {
  return (
    <div className="calc-screen" aria-busy={isLoading}>
      <div className="calc-expression" data-testid="calc-expression">
        {expression || '\u00A0'}
      </div>
      <output
        className="calc-value"
        aria-live="polite"
        aria-atomic="true"
        data-testid="calc-display"
      >
        {value}
      </output>
      {error && (
        <p className="calc-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
