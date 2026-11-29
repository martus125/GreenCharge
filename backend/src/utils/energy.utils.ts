import { INTERVAL_MS } from './date.utils.js';
import { CLEAN_ENERGY_SOURCES } from '../types/energy.types.js';

import type { EnergyDateRange, EnergyInterval, EnergySource } from '../types/energy.types.js';

const cleanEnergySources = new Set<string>(CLEAN_ENERGY_SOURCES);

export function normalizeIntervals(
  intervals: EnergyInterval[],
  range: EnergyDateRange,
): EnergyInterval[] {
  const rangeStart = Date.parse(range.from);
  const rangeEnd = Date.parse(range.to);

  const uniqueIntervals = new Map<number, EnergyInterval>();

  for (const interval of intervals) {
    const start = Date.parse(interval.from);
    const end = Date.parse(interval.to);

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < rangeStart ||
      end > rangeEnd ||
      end - start !== INTERVAL_MS ||
      start % INTERVAL_MS !== 0
    ) {
      continue;
    }

    uniqueIntervals.set(start, interval);
  }

  return [...uniqueIntervals.values()].sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}

export function calculateCleanEnergyPercentage(sources: EnergySource[]): number {
  return sources.reduce(
    (total, source) => (cleanEnergySources.has(source.fuel) ? total + source.perc : total),
    0,
  );
}

export function roundPercentage(value: number): number {
  return Math.round(value * 100) / 100;
}
