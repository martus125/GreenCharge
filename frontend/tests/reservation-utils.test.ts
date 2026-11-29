import { describe, expect, it, vi } from 'vitest';

import { getBookingStatus } from '../src/utils/booking.utils';
import { formatDate, formatDateTime } from '../src/utils/date.utils';
import {
  getReservationEnd,
  getStartOptions,
  londonTime,
  overlapsBooking,
} from '../src/utils/reservation.utils';
import { getSessionToken } from '../src/utils/session.utils';
import { booking } from './fixtures';

describe('London dates and reservation periods', () => {
  it('formats the calendar date and time in London, including midnight and the summer offset', () => {
    expect(formatDate('2027-07-02')).toBe('Fri, 02 Jul 2027');
    expect(formatDateTime('2027-07-01T23:30:00Z', true)).toBe('02 Jul 2027, 00:30 UTC+01:00');
  });

  it('calculates elapsed hours across midnight and the spring time change', () => {
    const start = londonTime('2027-03-27T23:30:00Z');
    expect(getReservationEnd(start, 3).toFormat('yyyy-MM-dd HH:mm ZZ')).toBe(
      '2027-03-28 03:30 +01:00',
    );
    expect(getStartOptions('2027-03-28', '01:30')).toEqual([]);
  });

  it('offers both autumn occurrences and treats them as different instants', () => {
    const [first, second] = getStartOptions('2027-10-31', '01:30');
    expect([first.offset, second.offset]).toEqual([60, 0]);
    expect(getReservationEnd(first, 1).toMillis()).toBe(second.toMillis());
  });

  it('rejects overlaps and accepts both touching boundaries', () => {
    const bookings = [{ ...booking, isOwnReservation: false }];
    const start = Date.parse(booking.startTime);
    const end = Date.parse(booking.endTime);
    expect(overlapsBooking(bookings, start - 1, start + 1)).toBe(true);
    expect(overlapsBooking(bookings, start + 1, end - 1)).toBe(true);
    expect(overlapsBooking(bookings, start - 1, start)).toBe(false);
    expect(overlapsBooking(bookings, end, end + 1)).toBe(false);
  });

  it('changes status at the exact boundaries and prioritizes cancellation', () => {
    const start = Date.parse(booking.startTime);
    expect(getBookingStatus(booking, start - 1)).toBe('upcoming');
    expect(getBookingStatus(booking, start)).toBe('in-progress');
    expect(getBookingStatus(booking, Date.parse(booking.endTime))).toBe('completed');
    expect(getBookingStatus({ ...booking, status: 'cancelled' }, start)).toBe('cancelled');
  });
});

it('replaces invalid session data with a UUID and reuses that token', () => {
  localStorage.setItem('greencharge_session', 'invalid');
  const generate = vi.spyOn(crypto, 'randomUUID');
  const token = getSessionToken();
  expect(token).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i);
  expect(getSessionToken()).toBe(token);
  expect(generate).toHaveBeenCalledTimes(1);
});
