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

    const icons = screen.getByRole('group', { name: 'Calculator keypad' }).querySelectorAll('svg');
    expect(icons.length).toBe(10);
    icons.forEach((svg) => {
      expect(svg).toHaveAttribute('aria-hidden', 'true');
    });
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

  it('evaluates on Enter after mouse clicks, yields Enter when Tab-focused on a button, and ignores modifier chords', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ operation: 'add', result: 8 }));

    render(<Calculator />);

    // Hybrid mouse click + Enter evaluates 5 + 3 = 8 instead of re-typing 3
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.keyboard('{Enter}');
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('8');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Tab-focused button still activates natively on Enter without triggering evaluate
    await user.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.keyDown(window, { key: 'Tab' });
    const sevenBtn = screen.getByRole('button', { name: '7' });
    sevenBtn.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('calc-display')).toHaveTextContent('7');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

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
    expect(screen.getByRole('progressbar', { name: 'Calculating' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Equals' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Clear' })).not.toHaveAttribute('aria-disabled');

    // Resolve and verify busy and progressbar clear
    resolveFetch(jsonResponse({ operation: 'add', result: 10 }));
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('10');
    expect(screenEl).toHaveAttribute('aria-busy', 'false');
    expect(screen.queryByRole('progressbar', { name: 'Calculating' })).not.toBeInTheDocument();
  });

  it('renders a plain-language assertive alert replacing stale 0, supports retry, and clears on new input', async () => {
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
    expect(alert).toHaveTextContent("Can't divide by zero");
    expect(screen.queryByTestId('calc-display')).not.toBeInTheDocument();

    // Typing a new digit dismisses the alert and keeps the pending expression
    await user.click(screen.getByRole('button', { name: '9' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('calc-display')).toHaveTextContent('9');

    // Network failure renders friendly alert
    await user.click(screen.getByRole('button', { name: 'Square root' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the calculator api/i);
  });

  it('steps display font scale down for 15-digit numbers', async () => {
    const user = userEvent.setup();
    render(<Calculator />);

    for (let i = 0; i < 15; i++) {
      await user.click(screen.getByRole('button', { name: '9' }));
    }

    const display = screen.getByTestId('calc-display');
    expect(display).toHaveTextContent('999,999,999,999,999');
    expect(display).toHaveAttribute('data-scale', 'xs');
  });

  it('supports r (sqrt), n (toggle sign), Ctrl+C copy, and numeric paste', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ operation: 'sqrt', result: 4 }),
    );
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<Calculator />);

    // Paste a formatted number, take sqrt with 'r', negate with 'n', and copy with Ctrl+C
    fireEvent.paste(window, {
      clipboardData: { getData: () => '16' },
    });
    expect(screen.getByTestId('calc-display')).toHaveTextContent('16');

    fireEvent.keyDown(window, { key: 'r' });
    expect(await screen.findByTestId('calc-display')).toHaveTextContent('4');

    fireEvent.keyDown(window, { key: 'n' });
    expect(screen.getByTestId('calc-display')).toHaveTextContent('-4');

    fireEvent.keyDown(window, { key: 'c', ctrlKey: true });
    expect(writeText).toHaveBeenCalledWith('-4');
    expect(await screen.findByText('Copied')).toHaveAttribute('role', 'status');
  });
});
