import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import App from '../src/App';
import LanguageProvider from '../src/i18n/LanguageProvider';
import { chargers, mockFetch, respond } from './fixtures';

it('switches the interface, calendar and errors without losing a reservation draft', async () => {
  window.history.replaceState(null, '', '#/reservations');
  mockFetch().mockResolvedValueOnce(respond(chargers)).mockResolvedValueOnce(respond([]));
  await import('../src/pages/Reservations');
  const user = userEvent.setup();
  let view: ReturnType<typeof render>;
  const app = (
    <LanguageProvider>
      <App />
    </LanguageProvider>
  );
  await act(async () => {
    view = render(app);
  });

  const date = await screen.findByLabelText('Start date');
  const time = screen.getByLabelText('Start time (London)');
  fireEvent.change(date, { target: { value: '2027-01-12' } });
  fireEvent.change(time, { target: { value: '13:17' } });

  await user.click(screen.getByRole('button', { name: 'Switch to Polish' }));
  expect(document.documentElement.lang).toBe('pl');
  expect(screen.getByRole('heading', { name: 'Rezerwacje', level: 1 })).toBeVisible();
  expect(screen.getByLabelText('Godzina rozpoczęcia (Londyn)')).toHaveValue('13:17');
  expect(screen.getByText('Wybierz pełną godzinę lub pół godziny.')).toBeVisible();
  expect(screen.getByText('Tydzień')).toBeVisible();

  view!.unmount();
  window.history.replaceState(null, '', '#/smart-charging');
  render(app);
  expect(screen.getByRole('heading', { name: 'Znajdź najlepszą porę ładowania' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Zmień język na angielski' }));
  expect(document.documentElement.lang).toBe('en');
  expect(screen.getByRole('heading', { name: 'Find your greenest charging time' })).toBeVisible();
});
