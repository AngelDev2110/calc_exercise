import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('App smoke', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders calculator and evaluates a basic operation via the API', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ operation: 'add', result: 15 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);
    expect(screen.getByRole('heading', { name: /calculator/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '1' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: 'Equals' }));

    expect(await screen.findByTestId('calc-display')).toHaveTextContent('15');
    expect(screen.getByTestId('calc-expression')).toHaveTextContent('10 + 5 =');
  });
});
