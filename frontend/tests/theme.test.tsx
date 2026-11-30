import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import App from '../src/App';

it('follows the system theme until the user picks a theme and restores that choice', async () => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  window.history.replaceState(null, '', '#/smart-charging');
  const user = userEvent.setup();
  const root = document.documentElement;
  const toggle = () => screen.getByRole('button', { name: 'Dark mode' });
  const view = render(<App />);

  expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  expect(root).not.toHaveAttribute('data-theme');

  await user.keyboard('{Tab}');
  expect(toggle()).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  expect(root).toHaveAttribute('data-theme', 'light');

  view.unmount();
  render(<App />);
  expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  expect(root).toHaveAttribute('data-theme', 'light');

  await user.click(toggle());
  expect(root).toHaveAttribute('data-theme', 'dark');
});
