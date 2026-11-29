import { vi } from 'vitest';

import type { Reservation } from '../src/types/reservation.types';
import type { DailyEnergyMix } from '../src/types/energy.types';

export const apiUrl = 'https://greencharge.test/api';
export const startTime = '2027-01-12T13:30:00.000Z';
export const endTime = '2027-01-12T15:30:00.000Z';

export const chargers = [
  { id: 1, name: 'North charger', location: 'North car park', powerKw: 22 },
  { id: 2, name: 'South charger', location: 'South car park', powerKw: 11 },
];

export const booking: Reservation = {
  id: '217313b0-95c5-4563-90bb-e09b807c6100',
  chargerId: 1,
  chargerName: chargers[0].name,
  chargerLocation: chargers[0].location,
  startTime,
  endTime,
  durationHours: 2,
  status: 'active',
  createdAt: '2027-01-10T09:00:00.000Z',
  cancelledAt: null,
};

export function energyDay(date: string, clean: number | null, count = 48): DailyEnergyMix {
  return {
    date,
    sources:
      clean === null
        ? []
        : [
            { fuel: 'wind', perc: clean },
            { fuel: 'gas', perc: 100 - clean },
          ],
    cleanEnergyPercentage: clean,
    intervalCount: count,
    expectedIntervalCount: 48,
    coveragePercentage: (count / 48) * 100,
    isComplete: count === 48,
    availableUntil: null,
  };
}

export function respond(data: unknown, status = 200) {
  return Response.json({ data }, { status });
}

export function rejectRequest(status: number, code: string, message = 'Request failed') {
  return Response.json({ error: { code, message } }, { status });
}

export function mockFetch() {
  return vi.mocked(fetch);
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((accept) => {
    resolve = accept;
  });
  return { promise, resolve };
}
