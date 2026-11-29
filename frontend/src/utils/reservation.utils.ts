import { DateTime } from 'luxon';

import { ApiError } from '../services/api';
import type { ChargerBooking } from '../types/charger.types';
import { ENERGY_TIME_ZONE } from './date.utils';

export const RESERVATION_DURATIONS = [1, 2, 3, 4, 5, 6];

export function londonTime(iso: string) {
  return DateTime.fromISO(iso, { zone: ENERGY_TIME_ZONE });
}

export function getReservationEnd(start: DateTime, durationHours: number) {
  return start.plus({ hours: durationHours });
}

export function getStartOptions(date: string, time: string) {
  const local = londonTime(`${date}T${time}`);

  // Luxon normalizes times in the spring gap. Require an exact round trip.
  if (local.toISODate() !== date || local.toFormat('HH:mm') !== time) {
    return [];
  }

  return local.getPossibleOffsets().sort((a, b) => a.toMillis() - b.toMillis());
}

export function overlapsBooking(bookings: ChargerBooking[], start: number, end: number) {
  return bookings.some(
    (booking) => start < Date.parse(booking.endTime) && end > Date.parse(booking.startTime),
  );
}

export function reservationError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.statusCode === 409 || error.code === 'RESERVATION_CONFLICT') {
      return 'This time is no longer available. Choose another charger or time.';
    }
    if (error.statusCode === 429) {
      return 'Too many requests. Wait a moment and try again.';
    }
    if (error.code === 'VALIDATION_ERROR' && error.details?.length) {
      return error.details.map((detail) => detail.message).join(' ');
    }
    return error.message;
  }
  return fallback;
}
