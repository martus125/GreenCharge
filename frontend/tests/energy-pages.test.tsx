import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import Dashboard from '../src/pages/Dashboard';
import SmartCharging from '../src/pages/SmartCharging';
import {
  apiUrl,
  energyDay,
  endTime,
  mockFetch,
  rejectRequest,
  respond,
  startTime,
} from './fixtures';

const mix = {
  timeZone: 'Europe/London',
  greenestDay: '2027-01-12',
  days: [
    energyDay('2027-01-11', 55),
    energyDay('2027-01-12', 76.25),
    energyDay('2027-01-13', 85, 24),
  ],
};

it('shows three days, their clean energy shares, and which days can be compared', async () => {
  mockFetch().mockResolvedValueOnce(respond(mix));
  render(<Dashboard onPlanCharging={vi.fn()} />);

  expect(screen.getByRole('status')).toHaveTextContent('Fetching energy data');
  const cards = await screen.findAllByRole('article');
  expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual([
    'Today',
    'Tomorrow',
    'Day after tomorrow',
  ]);
  expect(within(cards[1]).getByText('76.25%')).toBeVisible();
  expect(within(cards[1]).getByText('Greenest')).toBeVisible();
  expect(within(cards[2]).getByText('Partial data available')).toBeVisible();
  expect(screen.getByText(/12 Jan 2027 · 76.25% clean energy/)).toBeVisible();
  expect(screen.getByText(/cannot be included in the comparison/)).toBeVisible();
});

it('offers retry on a failed load and explains when no day has data', async () => {
  const user = userEvent.setup();
  mockFetch()
    .mockResolvedValueOnce(
      rejectRequest(503, 'ENERGY_DATA_UNAVAILABLE', 'Energy data is currently unavailable.'),
    )
    .mockResolvedValueOnce(
      respond({
        ...mix,
        greenestDay: null,
        days: mix.days.map((day) => energyDay(day.date, null, 0)),
      }),
    );
  render(<Dashboard onPlanCharging={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Energy data is currently unavailable.',
  );
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findAllByText('No forecast available yet.')).toHaveLength(3);
  expect(screen.getByText(/until at least one day has complete data/)).toBeVisible();
});

it('offers durations 1–6, explains a partial recommendation and passes the selected duration and start', async () => {
  const user = userEvent.setup();
  const onReserve = vi.fn();
  const fetchMock = mockFetch().mockImplementation(async () =>
    respond({
      window: {
        startTime,
        endTime,
        durationHours: 2,
        cleanEnergyPercentage: 80.3,
        intervalCount: 4,
      },
      forecastCoverage: { intervalCount: 60, expectedIntervalCount: 96, isComplete: false },
    }),
  );
  render(<SmartCharging onReserve={onReserve} />);

  const durations = within(screen.getByRole('group', { name: 'Charging duration' }));
  expect(durations.getAllByRole('button')).toHaveLength(6);
  for (const hours of [1, 2, 3, 4, 5, 6]) {
    expect(
      durations.getByRole('button', { name: hours === 1 ? '1 hour' : `${hours} hours` }),
    ).toBeEnabled();
  }
  await user.click(durations.getByRole('button', { name: '2 hours' }));
  expect(durations.getByRole('button', { name: '2 hours' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await user.click(screen.getByRole('button', { name: 'Find best charging time' }));
  expect(await screen.findByText('80.3%')).toBeVisible();
  expect(screen.getByText('12 Jan 2027, 13:30')).toBeVisible();
  expect(screen.getByText('12 Jan 2027, 15:30')).toBeVisible();
  expect(screen.getByText(/forecast is incomplete/)).toBeVisible();
  expect(fetchMock).toHaveBeenCalledWith(
    apiUrl + '/v1/energy/best-window?hours=2',
    expect.objectContaining({ method: 'GET' }),
  );
  await user.click(screen.getByRole('button', { name: 'Reserve this time' }));
  expect(onReserve).toHaveBeenCalledWith({ startTime, durationHours: 2 });
});

it('lets users retry a forecast after an API failure', async () => {
  const user = userEvent.setup();
  mockFetch().mockResolvedValueOnce(
    rejectRequest(502, 'ENERGY_PROVIDER_ERROR', 'Energy provider unavailable.'),
  );
  render(<SmartCharging onReserve={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Find best charging time' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Energy provider unavailable.');
  expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Reserve this time' })).not.toBeInTheDocument();
});

it('keeps the forecast below the recommendation and collapsed until opened', async () => {
  const user = userEvent.setup();
  await import('../src/components/ChargingForecast');
  const fetchMock = mockFetch().mockResolvedValueOnce(
    respond({
      window: { startTime, endTime, durationHours: 2, cleanEnergyPercentage: 80, intervalCount: 4 },
      forecastCoverage: {
        from: '2027-01-12T00:00:00Z',
        to: '2027-01-14T00:00:00Z',
        intervalCount: 4,
        expectedIntervalCount: 96,
        isComplete: false,
      },
      forecast: [0, 1, 2, 3].map((index) => ({
        startTime: new Date(Date.parse(startTime) + index * 1_800_000).toISOString(),
        cleanEnergyPercentage: 80,
      })),
    }),
  );
  render(<SmartCharging onReserve={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Find best charging time' }));
  const disclosure = await screen.findByText('Hourly energy forecast');
  expect(disclosure.closest('details')).not.toHaveAttribute('open');
  expect(screen.getByRole('button', { name: 'Reserve this time' })).toBeVisible();
  expect(screen.queryByRole('figure')).not.toBeInTheDocument();
  await user.click(disclosure);
  expect(await screen.findByRole('figure', { name: 'Clean energy share by time' })).toBeVisible();
  expect(screen.getByText('Recommended window')).toBeVisible();
  expect(screen.getByText('Gaps indicate missing forecast data.')).toBeVisible();
  expect(fetchMock).toHaveBeenCalledOnce();
});
