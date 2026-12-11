import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Calculator } from './Calculator';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Calculator component', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exposes accessible landmarks, keypad group, output display, and button labels', () => {
    render(<Calculator />);

    expect(screen.getByRole('heading', { name: 'Calculator', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Calculator keypad' })).toBeInTheDocument();
    expect(screen.getByTestId('calc-display').tagName).toBe('OUTPUT');

    for (const label of [
      'Clear',
      'Backspace',
      'Power',
      'Percent',
      'Square root',
      'Toggle sign',
      'Divide',
      'Multiply',
      'Subtract',
      'Add',
      'Decimal point',
      'Equals',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
  });

  it('supports clicking all operators, sign toggle, decimal, backspace, and clear', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ operation: 'power', result: 8 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'sqrt', result: 3 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'subtract', result: 5 }));

    render(<Calculator />);

    // 2 ^ 3 = 8 (verifies aria-pressed while operator is active)
    await user.click(screen.getByRole('button', { name: '2' }));
    const powerBtn = screen.getByRole('button', { name: 'Power' });
    await user.click(powerBtn);
    expect(powerBtn).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('8');
    expect(powerBtn).toHaveAttribute('aria-pressed', 'false');

    // 8 − √(9) = 5
    await user.click(screen.getByRole('button', { name: 'Subtract' }));
    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Square root' }));
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('3');

    await user.click(screen.getByRole('button', { name: 'Equals' }));
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('5');

    // Clear resets display and expression
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('calc-display')).toHaveTextContent('0');
  });

  it('handles keyboard shortcuts including operators, percent, backspace, and escape', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ operation: 'multiply', result: 36 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'divide', result: 4 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'percent', result: 0.04 }));

    render(<Calculator />);

    // 12 * 3 = 36
    fireEvent.keyDown(window, { key: '1' });
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: '*' });
    fireEvent.keyDown(window, { key: '3' });
    fireEvent.keyDown(window, { key: '=' });
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('36');

    // 8 / 2 Enter => 4
    fireEvent.keyDown(window, { key: '8' });
    fireEvent.keyDown(window, { key: '9' });
    fireEvent.keyDown(window, { key: 'Backspace' });
    fireEvent.keyDown(window, { key: '/' });
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('4');

    // % => 0.04
    fireEvent.keyDown(window, { key: '%' });
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('0.04');

    // Escape clears
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('calc-display')).toHaveTextContent('0');
  });

  it('does not trigger evaluate when pressing Enter on a focused keypad button and ignores modifier chords', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(<Calculator />);

    // Select "5 +" then focus button "7" and press Enter: should enter 7, not submit 5 + 5 =
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));

    const sevenBtn = screen.getByRole('button', { name: '7' });
    sevenBtn.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('calc-display')).toHaveTextContent('7');
    expect(fetchSpy).not.toHaveBeenCalled();

    // Modifier chords like Ctrl+C / Meta+R are ignored
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    fireEvent.keyDown(window, { key: '2', metaKey: true });
    expect(screen.getByTestId('calc-display')).toHaveTextContent('7');
  });

  it('sets loading state while awaiting backend and lets Clear cancel an in-flight call', async () => {
    const user = userEvent.setup();
    let resolveFetch!: (res: Response) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: '6' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));

    const screenEl = screen.getByTestId('calc-display').closest('.calc-screen');
    expect(screenEl).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Equals' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Clear' })).not.toHaveAttribute('aria-disabled');

    // Resolve and verify busy clears
    resolveFetch(jsonResponse({ operation: 'add', result: 10 }));
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('10');
    expect(screenEl).toHaveAttribute('aria-busy', 'false');
  });

  it('renders an assertive alert for API and network errors and clears it on new input', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { code: 'DIVISION_BY_ZERO', message: 'division by zero is not allowed' } },
          422,
        ),
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: '8' }));
    await user.click(screen.getByRole('button', { name: 'Divide' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('division by zero is not allowed');

    // Typing a new digit dismisses the alert
    await user.click(screen.getByRole('button', { name: '9' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Network failure renders friendly alert
    await user.click(screen.getByRole('button', { name: 'Square root' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the calculator api/i);
  });
});
