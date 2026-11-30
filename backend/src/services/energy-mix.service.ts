import { DateTime } from 'luxon';

import { ENERGY_TIME_ZONE, INTERVAL_MS, getEnergyDateRange } from '../utils/date.utils.js';

import {
  calculateCleanEnergyPercentage,
  normalizeIntervals,
  roundPercentage,
} from '../utils/energy.utils.js';

import { getEnergyIntervals } from './carbon-intensity.service.js';

import type {
  DailyEnergyMix,
  EnergyInterval,
  EnergyMixResponse,
  EnergySource,
} from '../types/energy.types.js';

export function calculateDailyEnergyMix(
  intervals: EnergyInterval[],
  day: DateTime,
): DailyEnergyMix {
  return roundDailyMix(calculateUnroundedDailyMix(intervals, day));
}

function roundDailyMix(mix: DailyEnergyMix): DailyEnergyMix {
  return {
    ...mix,
    cleanEnergyPercentage:
      mix.cleanEnergyPercentage === null ? null : roundPercentage(mix.cleanEnergyPercentage),
  };
}

function calculateUnroundedDailyMix(intervals: EnergyInterval[], day: DateTime): DailyEnergyMix {
  const dayStart = day.setZone(ENERGY_TIME_ZONE).startOf('day');
  const dayEnd = dayStart.plus({ days: 1 });

  const startMs = dayStart.toMillis();
  const endMs = dayEnd.toMillis();

  const expectedIntervalCount = (endMs - startMs) / INTERVAL_MS;

  const dayIntervals = intervals.filter(
    (interval) => Date.parse(interval.from) >= startMs && Date.parse(interval.to) <= endMs,
  );

  const intervalCount = dayIntervals.length;

  if (intervalCount === 0) {
    return {
      date: dayStart.toFormat('yyyy-MM-dd'),
      sources: [],
      cleanEnergyPercentage: null,
      intervalCount: 0,
      expectedIntervalCount,
      coveragePercentage: 0,
      isComplete: false,
      availableUntil: null,
    };
  }

  const sourceTotals = new Map<string, number>();
  let totalCleanEnergy = 0;

  for (const interval of dayIntervals) {
    for (const source of interval.generationmix) {
      const currentTotal = sourceTotals.get(source.fuel) ?? 0;

      sourceTotals.set(source.fuel, currentTotal + source.perc);
    }

    totalCleanEnergy += calculateCleanEnergyPercentage(interval.generationmix);
  }

  const sources: EnergySource[] = [...sourceTotals.entries()]
    .map(([fuel, total]) => ({
      fuel,
      perc: roundPercentage(total / intervalCount),
    }))
    .sort((a, b) => b.perc - a.perc);

  const latestEnd = Math.max(...dayIntervals.map((interval) => Date.parse(interval.to)));

  return {
    date: dayStart.toFormat('yyyy-MM-dd'),
    sources,
    cleanEnergyPercentage: totalCleanEnergy / intervalCount,
    intervalCount,
    expectedIntervalCount,
    coveragePercentage: roundPercentage((intervalCount / expectedIntervalCount) * 100),
    isComplete: intervalCount === expectedIntervalCount,
    availableUntil: new Date(latestEnd).toISOString(),
  };
}

export function calculateEnergyMix(
  intervals: EnergyInterval[],
  now: DateTime = DateTime.utc(),
): EnergyMixResponse {
  const today = now.setZone(ENERGY_TIME_ZONE).startOf('day');

  const normalizedIntervals = normalizeIntervals(intervals, getEnergyDateRange(now));

  const days = Array.from({ length: 3 }, (_, index) =>
    calculateUnroundedDailyMix(normalizedIntervals, today.plus({ days: index })),
  );

  const completeDays = days.filter((day) => day.isComplete && day.cleanEnergyPercentage !== null);

  const greenestDay = completeDays.reduce<DailyEnergyMix | null>((best, day) => {
    if (
      best === null ||
      (day.cleanEnergyPercentage ?? 0) > (best.cleanEnergyPercentage ?? 0) + 1e-9
    ) {
      return day;
    }

    return best;
  }, null);

  return {
    timeZone: ENERGY_TIME_ZONE,
    days: days.map(roundDailyMix),
    greenestDay: greenestDay?.date ?? null,
  };
}

export async function getEnergyMix(): Promise<EnergyMixResponse> {
  const now = DateTime.utc();
  const range = getEnergyDateRange(now);

  const intervals = await getEnergyIntervals(range);

  return calculateEnergyMix(intervals, now);
}
