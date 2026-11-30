import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import App from '../src/App';
import { chargers, endTime, mockFetch, respond, startTime } from './fixtures';

it('starts on Dashboard and carries a Smart Charging recommendation through navigation', async () => {
  const user = userEvent.setup();
  const fetchMock = mockFetch()
    .mockResolvedValueOnce(respond({ timeZone: 'Europe/London', days: [], greenestDay: null }))
    .mockResolvedValueOnce(
      respond({
        window: {
          startTime,
          endTime,
          durationHours: 2,
          cleanEnergyPercentage: 80,
          intervalCount: 4,
        },
        forecastCoverage: { isComplete: true, intervalCount: 96, expectedIntervalCount: 96 },
      }),
    )
    .mockResolvedValueOnce(respond(chargers))
    .mockResolvedValueOnce(respond([]))
    .mockResolvedValueOnce(respond([]));
  await Promise.all([import('../src/pages/Dashboard'), import('../src/pages/Reservations')]);
  await act(async () => {
    render(<App />);
  });

  await user.click(await screen.findByRole('button', { name: 'Plan a charge' }));
  await user.click(screen.getByRole('button', { name: '2 hours' }));
  await user.click(screen.getByRole('button', { name: 'Find best charging time' }));
  const reserve = await screen.findByRole('button', { name: 'Reserve this time' });
  await act(async () => {
    await user.click(reserve);
  });
  expect(await screen.findByLabelText('Start date')).toHaveValue('2027-01-12');
  expect(window.location.hash).toBe('#/reservations');
  expect(screen.getByLabelText('Start time (London)')).toHaveValue('13:30');
  expect(screen.getByLabelText('Duration')).toHaveValue('2');
  expect(fetchMock.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);

  const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }));
  expect(navigation.getByRole('button', { name: 'Reservations' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await user.click(navigation.getByRole('button', { name: 'My Bookings' }));
  expect(await screen.findByRole('heading', { name: 'No reservations yet' })).toBeVisible();
  expect(window.location.hash).toBe('#/my-bookings');
});
