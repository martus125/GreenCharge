import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import Reservations from '../src/pages/Reservations';
import {
  booking,
  chargers,
  deferred,
  mockFetch,
  rejectRequest,
  respond,
  startTime,
} from './fixtures';

const draft = { startTime, durationHours: 2 };
const occupied = [{ chargerId: 1, startTime, endTime: booking.endTime, isOwnReservation: false }];

function renderReservations(initialDraft = draft) {
  return render(<Reservations draft={initialDraft} onViewBookings={vi.fn()} />);
}

function confirmButton() {
  return screen.getByRole('button', { name: 'Confirm reservation' });
}

it('loads charger availability, aborts superseded reads and ignores a late response', async () => {
  const user = userEvent.setup();
  const oldAvailability = deferred<Response>();
  const newAvailability = deferred<Response>();
  const fetchMock = mockFetch()
    .mockResolvedValueOnce(respond(chargers))
    .mockReturnValueOnce(oldAvailability.promise)
    .mockReturnValueOnce(newAvailability.promise);
  const view = renderReservations();
  expect(screen.getByRole('status')).toHaveTextContent('Loading chargers');

  const south = await screen.findByRole('button', { name: /South charger.*11 kW/ });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(confirmButton()).toBeDisabled();
  await user.click(south);

  const oldSignal = fetchMock.mock.calls[1][1]?.signal;
  const newSignal = fetchMock.mock.calls[2][1]?.signal;
  expect(oldSignal?.aborted).toBe(true);
  expect(south).toHaveAttribute('aria-pressed', 'true');
  await act(async () => oldAvailability.resolve(respond(occupied)));
  expect(confirmButton()).toBeDisabled();
  expect(screen.queryByText(/overlaps an existing reservation/)).not.toBeInTheDocument();
  view.unmount();
  expect(newSignal?.aborted).toBe(true);
});

it('validates missing fields, past times, a spring gap and overlapping reservations', async () => {
  mockFetch().mockResolvedValueOnce(respond(chargers)).mockResolvedValueOnce(respond(occupied));
  render(<Reservations draft={null} onViewBookings={vi.fn()} />);

  const date = await screen.findByLabelText('Start date');
  const time = screen.getByLabelText('Start time (London)');
  expect(confirmButton()).toBeDisabled();
  fireEvent.change(date, { target: { value: '2027-01-12' } });
  fireEvent.change(time, { target: { value: '13:17' } });
  expect(screen.getByText('Choose a start time on the hour or half hour.')).toBeVisible();
  expect(confirmButton()).toBeDisabled();
  fireEvent.change(date, { target: { value: '2027-01-10' } });
  fireEvent.change(time, { target: { value: '13:30' } });
  expect(screen.getByText('Choose a start time in the future.')).toBeVisible();
  fireEvent.change(date, { target: { value: '2027-03-28' } });
  fireEvent.change(time, { target: { value: '01:30' } });
  expect(screen.getByText(/local time does not exist/)).toBeVisible();
  fireEvent.change(date, { target: { value: '2027-01-12' } });
  fireEvent.change(time, { target: { value: '13:30' } });
  expect(await screen.findByText(/overlaps an existing reservation/)).toBeVisible();
  expect(confirmButton()).toBeDisabled();
  fireEvent.change(time, { target: { value: '15:30' } });
  expect(confirmButton()).toBeEnabled();
});

it('posts one reservation during a pending submission, then refreshes the calendar', async () => {
  const user = userEvent.setup();
  const request = deferred<Response>();
  const fetchMock = mockFetch()
    .mockResolvedValueOnce(respond(chargers))
    .mockResolvedValueOnce(respond([]))
    .mockReturnValueOnce(request.promise)
    .mockResolvedValueOnce(
      respond(occupied.map((entry) => ({ ...entry, isOwnReservation: true }))),
    );
  renderReservations();

  await waitFor(() => expect(confirmButton()).toBeEnabled());
  await user.dblClick(confirmButton());
  expect(screen.getByRole('button', { name: 'Confirming…' })).toBeDisabled();
  expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1);
  expect(fetchMock.mock.calls[2][1]?.body).toBe(
    JSON.stringify({ chargerId: 1, startTime, durationHours: 2 }),
  );
  await act(async () => request.resolve(respond(booking, 201)));
  expect(await screen.findByText(/Reservation confirmed for North charger/)).toBeVisible();
  expect(await screen.findByTitle(/Your reservation ·/)).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

it('handles a race with another user by showing HTTP 409 and reloading availability', async () => {
  const user = userEvent.setup();
  const fetchMock = mockFetch()
    .mockResolvedValueOnce(respond(chargers))
    .mockResolvedValueOnce(respond([]))
    .mockResolvedValueOnce(rejectRequest(409, 'RESERVATION_CONFLICT'))
    .mockResolvedValueOnce(respond(occupied));
  renderReservations();

  await waitFor(() => expect(confirmButton()).toBeEnabled());
  await user.click(confirmButton());
  expect(await screen.findByRole('alert')).toHaveTextContent('This time is no longer available');
  expect(await screen.findByText(/overlaps an existing reservation/)).toBeVisible();
  expect(confirmButton()).toBeDisabled();
  expect(fetchMock).toHaveBeenCalledTimes(4);
});
