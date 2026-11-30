import {
  insertReservation,
  findReservationsByUserId,
  findReservationByIdAndUserId,
  findActiveBookingsByChargerId,
  cancelReservationByIdAndUserId,
} from '../repositories/reservation.repository.js';

import { getChargerById } from './charger.service.js';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

import { calculateReservationPeriod } from '../utils/reservation.utils.js';

import { isPostgresError, POSTGRES_ERROR_CODES } from '../utils/database.utils.js';

import type {
  CreateReservationInput,
  Reservation,
  ReservationRow,
  ReservationBooking,
  ReservationBookingRow,
} from '../types/reservation.types.js';

function mapReservation(row: ReservationRow): Reservation {
  const durationHours = (row.end_time.getTime() - row.start_time.getTime()) / (60 * 60 * 1000);

  return {
    id: row.id,
    chargerId: row.charger_id,
    chargerName: row.charger_name,
    chargerLocation: row.charger_location,
    startTime: row.start_time.toISOString(),
    endTime: row.end_time.toISOString(),
    durationHours,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    cancelledAt: row.cancelled_at?.toISOString() ?? null,
  };
}

export async function createReservation(
  userId: string,
  input: CreateReservationInput,
): Promise<Reservation> {
  await getChargerById(input.chargerId);

  const period = calculateReservationPeriod(input.startTime, input.durationHours);

  try {
    const reservation = await insertReservation({
      chargerId: input.chargerId,
      userId,
      startTime: period.startTime,
      endTime: period.endTime,
    });

    return mapReservation(reservation);
  } catch (error: unknown) {
    if (isPostgresError(error, POSTGRES_ERROR_CODES.EXCLUSION_VIOLATION)) {
      throw new AppError(
        409,
        ERROR_CODES.RESERVATION_CONFLICT,
        'The selected charging station is already booked for this time period.',
      );
    }

    if (isPostgresError(error, POSTGRES_ERROR_CODES.FOREIGN_KEY_VIOLATION)) {
      throw new AppError(
        404,
        ERROR_CODES.CHARGER_NOT_FOUND,
        'The requested charging station was not found.',
      );
    }

    throw error;
  }
}
export async function getUserReservations(userId: string): Promise<Reservation[]> {
  const reservations = await findReservationsByUserId(userId);

  return reservations.map(mapReservation);
}

export async function getUserReservationById(
  userId: string,
  reservationId: string,
): Promise<Reservation> {
  const reservation = await findReservationByIdAndUserId(reservationId, userId);

  if (!reservation) {
    throw new AppError(
      404,
      ERROR_CODES.RESERVATION_NOT_FOUND,
      'The requested reservation was not found.',
    );
  }

  return mapReservation(reservation);
}
function mapReservationBooking(row: ReservationBookingRow): ReservationBooking {
  return {
    chargerId: row.charger_id,
    startTime: row.start_time.toISOString(),
    endTime: row.end_time.toISOString(),
    isOwnReservation: row.is_own_reservation,
  };
}

export async function getChargerReservations(
  chargerId: number,
  userId: string,
): Promise<ReservationBooking[]> {
  await getChargerById(chargerId);

  const reservations = await findActiveBookingsByChargerId(chargerId, userId);

  return reservations.map(mapReservationBooking);
}
export async function cancelUserReservation(userId: string, reservationId: string): Promise<void> {
  const cancelled = await cancelReservationByIdAndUserId(reservationId, userId);

  if (cancelled) {
    return;
  }

  const reservation = await findReservationByIdAndUserId(reservationId, userId);

  if (!reservation) {
    throw new AppError(
      404,
      ERROR_CODES.RESERVATION_NOT_FOUND,
      'The requested reservation was not found.',
    );
  }

  if (reservation.status === 'cancelled') {
    return;
  }

  throw new AppError(
    409,
    ERROR_CODES.RESERVATION_ALREADY_ENDED,
    'The reservation has already ended.',
  );
}
