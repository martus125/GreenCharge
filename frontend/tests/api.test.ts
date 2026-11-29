import { expect, it } from 'vitest';

import { getChargerBookings, getChargers } from '../src/services/charger.service';
import { getBestChargingWindow, getEnergyMix } from '../src/services/energy.service';
import {
  cancelReservation,
  createReservation,
  getReservations,
} from '../src/services/reservation.service';
import { apiUrl, booking, mockFetch, rejectRequest, respond, startTime } from './fixtures';

it('builds versioned URLs and authenticates only protected requests with the same token', async () => {
  const fetchMock = mockFetch().mockImplementation(async () => respond([]));
  await getEnergyMix();
  await getBestChargingWindow(3);
  await getChargers();
  await getChargerBookings(7);
  await getReservations();
  await createReservation({ chargerId: 7, startTime, durationHours: 2 });
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(
    [
      '/energy/mix',
      '/energy/best-window?hours=3',
      '/chargers',
      '/chargers/7/reservations',
      '/reservations',
      '/reservations',
    ].map((path) => apiUrl + '/v1' + path),
  );
  const headers = fetchMock.mock.calls.map(([, options]) => new Headers(options?.headers));
  expect(headers.slice(0, 3).map((header) => header.get('Authorization'))).toEqual([
    null,
    null,
    null,
  ]);
  expect(headers.slice(3).map((header) => header.get('Authorization'))).toEqual(
    Array(3).fill('Bearer ' + localStorage.getItem('greencharge_session')),
  );
  expect(headers[5].get('Content-Type')).toBe('application/json');
  expect(fetchMock.mock.calls[5][1]).toMatchObject({
    method: 'POST',
    body: JSON.stringify({ chargerId: 7, startTime, durationHours: 2 }),
  });
});

it('accepts an empty 204 cancellation response', async () => {
  const fetchMock = mockFetch().mockResolvedValueOnce(new Response(null, { status: 204 }));
  await expect(cancelReservation(booking.id)).resolves.toBeUndefined();
  expect(fetchMock).toHaveBeenCalledWith(
    apiUrl + '/v1/reservations/' + booking.id,
    expect.objectContaining({ method: 'DELETE' }),
  );
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('Authorization')).toBe(true);
});

it('preserves API error details and maps non-JSON and network failures', async () => {
  mockFetch()
    .mockResolvedValueOnce(rejectRequest(409, 'RESERVATION_CONFLICT'))
    .mockResolvedValueOnce(new Response('Unavailable', { status: 502 }))
    .mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await expect(getReservations()).rejects.toMatchObject({
    statusCode: 409,
    code: 'RESERVATION_CONFLICT',
  });
  await expect(getReservations()).rejects.toMatchObject({
    statusCode: 502,
    code: 'REQUEST_FAILED',
  });
  await expect(getReservations()).rejects.toMatchObject({ statusCode: 0, code: 'NETWORK_ERROR' });
});

it('passes the abort signal through and preserves the abort error', async () => {
  const controller = new AbortController();
  const abortError = new DOMException('Aborted', 'AbortError');
  mockFetch().mockImplementationOnce(
    (_url, options) =>
      new Promise((_resolve, reject) => {
        options?.signal?.addEventListener('abort', () => reject(abortError), { once: true });
      }),
  );
  const request = getChargerBookings(1, controller.signal);
  const assertion = expect(request).rejects.toBe(abortError);
  controller.abort();
  await assertion;
});
