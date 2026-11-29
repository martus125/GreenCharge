import { apiRequest, apiDelete } from './api';

import type {
  Reservation,
  CreateReservationInput,
} from '../types/reservation.types';

export function getReservations(
  signal?: AbortSignal,
): Promise<Reservation[]> {
  return apiRequest<Reservation[]>(
    '/reservations',
    {
      authenticated: true,
      signal,
    },
  );
}

export function createReservation(
  input: CreateReservationInput,
): Promise<Reservation> {
  return apiRequest<Reservation>(
    '/reservations',
    {
      method: 'POST',
      body: input,
      authenticated: true,
    },
  );
}

export function cancelReservation(
  reservationId: string,
): Promise<void> {
  return apiDelete(
    `/reservations/${reservationId}`,
  );
}