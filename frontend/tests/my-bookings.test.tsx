import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import MyBookings from '../src/pages/MyBookings';
import { apiUrl, booking, mockFetch, rejectRequest, respond } from './fixtures';

const history = [
  booking,
  {
    ...booking,
    id: 'running',
    chargerName: 'Running charger',
    startTime: '2027-01-11T08:00:00Z',
    endTime: '2027-01-11T10:00:00Z',
  },
  {
    ...booking,
    id: 'completed',
    chargerName: 'Completed charger',
    startTime: '2027-01-10T08:00:00Z',
    endTime: '2027-01-10T10:00:00Z',
  },
  { ...booking, id: 'cancelled', chargerName: 'Cancelled charger', status: 'cancelled' as const },
];

it('shows booking counts and allows each status to be filtered', async () => {
  const user = userEvent.setup();
  mockFetch().mockResolvedValueOnce(respond(history));
  render(<MyBookings onBrowseReservations={vi.fn()} />);
  const list = await screen.findByRole('list', { name: 'Your reservations' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(4);
  expect(within(list).getAllByRole('button', { name: 'Cancel reservation' })).toHaveLength(2);
  const exports = within(list).getAllByRole('link', { name: 'Add to calendar' });
  expect(exports).toHaveLength(1);
  expect(exports[0]).toHaveAttribute('download', 'greencharge-reservation.ics');
  const href = exports[0].getAttribute('href') ?? '';
  expect(href).toMatch(/^data:text\/calendar;charset=utf-8,/);
  expect(decodeURIComponent(href)).toContain('SUMMARY:EV charging at North charger');
  expect(within(list).getAllByText('12 Jan 2027, 13:30 UTC+00:00')).toHaveLength(2);
  expect(within(list).getAllByText('2 hours')).toHaveLength(4);
  const filters = within(screen.getByRole('group', { name: 'Filter reservations' }));
  const expected = [
    ['Upcoming', 'North charger'],
    ['In progress', 'Running charger'],
    ['Completed', 'Completed charger'],
    ['Cancelled', 'Cancelled charger'],
  ];
  for (const [filter, charger] of expected) {
    await user.click(filters.getByRole('button', { name: filter }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByRole('heading', { name: charger })).toBeVisible();
    expect(within(list).queryAllByRole('link', { name: 'Add to calendar' })).toHaveLength(
      filter === 'Upcoming' ? 1 : 0,
    );
    expect(filters.getByRole('button', { name: filter })).toHaveAttribute('aria-pressed', 'true');
  }
  await user.click(filters.getByRole('button', { name: 'All' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(4);
});

it('offers a way to reserve when the history is empty', async () => {
  const user = userEvent.setup();
  const browse = vi.fn();
  mockFetch().mockResolvedValueOnce(respond([]));
  render(<MyBookings onBrowseReservations={browse} />);
  expect(await screen.findByRole('heading', { name: 'No reservations yet' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Browse reservations' }));
  expect(browse).toHaveBeenCalledOnce();
});

it('keeps the booking when the dialog is dismissed and refreshes after one successful cancellation', async () => {
  const user = userEvent.setup();
  const fetchMock = mockFetch()
    .mockResolvedValueOnce(respond([booking]))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(respond([{ ...booking, status: 'cancelled' }]));
  render(<MyBookings onBrowseReservations={vi.fn()} />);

  const cancel = await screen.findByRole('button', { name: 'Cancel reservation' });
  await user.click(cancel);
  const dialog = screen.getByRole('dialog', { name: 'Cancel reservation?' });
  expect(dialog).toHaveAccessibleDescription(/North charger.*12 Jan 2027, 13:30/);
  expect(within(dialog).getByRole('button', { name: 'Keep reservation' })).toHaveFocus();
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(dialog).not.toBeInTheDocument();
  expect(cancel).toHaveFocus();
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await user.click(cancel);
  await user.dblClick(screen.getByRole('button', { name: 'Confirm cancellation' }));
  expect(await screen.findByText('Reservation at North charger cancelled.')).toHaveFocus();
  expect(await within(await screen.findByRole('list')).findByText('Cancelled')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Cancel reservation' })).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.map(([url, options]) => [url, options?.method])).toEqual([
    [apiUrl + '/v1/reservations', 'GET'],
    [apiUrl + '/v1/reservations/' + booking.id, 'DELETE'],
    [apiUrl + '/v1/reservations', 'GET'],
  ]);
});

it('offers retry for load errors and shows a friendly cancellation error', async () => {
  const user = userEvent.setup();
  mockFetch()
    .mockResolvedValueOnce(rejectRequest(500, 'INTERNAL_SERVER_ERROR', 'Raw internal details'))
    .mockResolvedValueOnce(respond([booking]))
    .mockResolvedValueOnce(rejectRequest(429, 'RATE_LIMIT_EXCEEDED', 'Raw rate limit details'));
  render(<MyBookings onBrowseReservations={vi.fn()} />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'GreenCharge is temporarily unavailable.',
  );
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  await user.click(await screen.findByRole('button', { name: 'Cancel reservation' }));
  await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests.');
  expect(screen.getByRole('button', { name: 'Confirm cancellation' })).toBeEnabled();
  expect(screen.queryByText(/Raw .* details/)).not.toBeInTheDocument();
});
