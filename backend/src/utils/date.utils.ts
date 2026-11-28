import { DateTime } from 'luxon';

import type { EnergyDateRange } from '../types/energy.types.js';

export const ENERGY_TIME_ZONE = 'Europe/London';

export const INTERVAL_MINUTES = 30;

export const INTERVAL_MS = INTERVAL_MINUTES * 60 * 1000;

export function toApiDate(date: DateTime): string {
  return date.toUTC().toFormat("yyyy-MM-dd'T'HH:mm'Z'");
}

export function getEnergyDateRange(now: DateTime = DateTime.utc()): EnergyDateRange {
  const today = now.setZone(ENERGY_TIME_ZONE).startOf('day');

  return {
    from: toApiDate(today),
    to: toApiDate(today.plus({ days: 3 })),
  };
}

export function getChargingDateRange(now: DateTime = DateTime.utc()): EnergyDateRange {
  const tomorrow = now.setZone(ENERGY_TIME_ZONE).startOf('day').plus({ days: 1 });

  return {
    from: toApiDate(tomorrow),
    to: toApiDate(tomorrow.plus({ days: 2 })),
  };
}
