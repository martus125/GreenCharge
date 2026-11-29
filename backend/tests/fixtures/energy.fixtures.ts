import { DateTime } from 'luxon';

import type { EnergyInterval } from '../../src/types/energy.types.js';

export function createEnergyInterval(start: DateTime, cleanPercentage: number): EnergyInterval {
  return {
    from: start.toUTC().toISO()!,
    to: start.plus({ minutes: 30 }).toUTC().toISO()!,
    generationmix: [
      {
        fuel: 'wind',
        perc: cleanPercentage,
      },
      {
        fuel: 'gas',
        perc: 100 - cleanPercentage,
      },
    ],
  };
}

export function createEnergyIntervals(start: DateTime, percentages: number[]): EnergyInterval[] {
  return percentages.map((percentage, index) =>
    createEnergyInterval(start.plus({ minutes: index * 30 }), percentage),
  );
}

export function createFullDay(day: DateTime, cleanPercentage: number): EnergyInterval[] {
  const start = day.setZone('Europe/London').startOf('day');

  const end = start.plus({ days: 1 });

  const intervalCount = (end.toMillis() - start.toMillis()) / (30 * 60 * 1000);

  return createEnergyIntervals(
    start,
    Array.from({ length: intervalCount }, () => cleanPercentage),
  );
}
