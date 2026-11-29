import { apiRequest } from './api';

import type {
  Charger,
  ChargerBooking,
} from '../types/charger.types';

export function getChargers(
  signal?: AbortSignal,
): Promise<Charger[]> {
  return apiRequest<Charger[]>('/chargers', {
    signal,
  });
}

export function getChargerBookings(
  chargerId: number,
  signal?: AbortSignal,
): Promise<ChargerBooking[]> {
  return apiRequest<ChargerBooking[]>(
    `/chargers/${chargerId}/reservations`,
    {
      authenticated: true,
      signal,
    },
  );
}