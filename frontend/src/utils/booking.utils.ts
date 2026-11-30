import { ApiError } from '../services/api';
import type { Reservation } from '../types/reservation.types';

export const BOOKING_STATUSES = {
  upcoming: 'Upcoming',
  'in-progress': 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
} as const;

export type BookingStatus = keyof typeof BOOKING_STATUSES;

export function getBookingStatus(reservation: Reservation, now: number): BookingStatus {
  if (reservation.status === 'cancelled') return 'cancelled';
  if (now < Date.parse(reservation.startTime)) return 'upcoming';
  if (now >= Date.parse(reservation.endTime)) return 'completed';
  return 'in-progress';
}

export function canCancelBooking(status: BookingStatus) {
  return status === 'upcoming' || status === 'in-progress';
}

export function bookingError(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === 'RESERVATION_ALREADY_ENDED') return 'This reservation has already ended.';

  switch (error.statusCode) {
    case 0:
      return 'Unable to connect to GreenCharge. Check your connection and try again.';
    case 401:
      return 'Your booking session could not be verified. Reload the page and try again.';
    case 404:
      return 'The reservation could not be found. Refresh My Bookings and try again.';
    case 429:
      return 'Too many requests. Wait a moment and try again.';
    default:
      return error.statusCode >= 500
        ? 'GreenCharge is temporarily unavailable. Please try again shortly.'
        : fallback;
  }
}
