interface DisplayProps {
  expression: string;
  value: string;
  error: string | null;
  isLoading: boolean;
}

function getValueScale(value: string): 'lg' | 'md' | 'sm' | 'xs' {
  const len = value.length;
  if (len <= 10) return 'lg';
  if (len <= 14) return 'md';
  if (len <= 18) return 'sm';
  return 'xs';
}

export function Display({ expression, value, error, isLoading }: DisplayProps) {
  return (
    <div className="calc-screen" aria-busy={isLoading} data-error={error ? 'true' : undefined}>
      {isLoading && (
        <>
          <div className="calc-progress" role="progressbar" aria-label="Calculating" />
          <span className="visually-hidden">Calculating…</span>
        </>
      )}
      <div id="calc-expression" className="calc-expression" data-testid="calc-expression">
        {expression || '\u00A0'}
      </div>
      {error ? (
        <div className="calc-error-slot">
          <p className="calc-error" role="alert">
            {error}
          </p>
          <span className="calc-error-hint">Type a number, press = to retry, or C to clear</span>
        </div>
      ) : (
        <output
          className="calc-value"
          data-scale={getValueScale(value)}
          aria-live="polite"
          aria-atomic="true"
          aria-describedby="calc-expression"
          data-testid="calc-display"
        >
          {value}
        </output>
      )}
    </div>
  );
}
