import { DateTime } from 'luxon';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

import { getEnergyDateRange, getChargingDateRange, INTERVAL_MS } from '../utils/date.utils.js';

import {
  calculateCleanEnergyPercentage,
  normalizeIntervals,
  roundPercentage,
} from '../utils/energy.utils.js';

import { getEnergyIntervals } from './carbon-intensity.service.js';

import type {
  EnergyInterval,
  ChargingWindow,
  ChargingWindowResponse,
} from '../types/energy.types.js';

export function calculateBestChargingWindow(
  intervals: EnergyInterval[],
  durationHours: number,
  now: DateTime = DateTime.utc(),
): ChargingWindowResponse {
  if (!Number.isInteger(durationHours) || durationHours < 1 || durationHours > 6) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Charging duration must be a whole number between 1 and 6 hours.',
    );
  }

  const range = getChargingDateRange(now);

  const normalizedIntervals = normalizeIntervals(intervals, range);

  const requiredIntervals = durationHours * 2;

  const cleanEnergyValues = normalizedIntervals.map((interval) =>
    calculateCleanEnergyPercentage(interval.generationmix),
  );

  let windowSum = 0;
  let windowStart = 0;

  let bestStart = -1;
  let bestSum = Number.NEGATIVE_INFINITY;

  for (let windowEnd = 0; windowEnd < normalizedIntervals.length; windowEnd++) {
    // Reset the window when consecutive intervals are missing.
    if (windowEnd > 0) {
      const previous = normalizedIntervals[windowEnd - 1];
      const current = normalizedIntervals[windowEnd];

      if (Date.parse(previous.to) !== Date.parse(current.from)) {
        windowStart = windowEnd;
        windowSum = 0;
      }
    }

    windowSum += cleanEnergyValues[windowEnd];

    // Keep only the required number of intervals.
    if (windowEnd - windowStart + 1 > requiredIntervals) {
      windowSum -= cleanEnergyValues[windowStart];
      windowStart++;
    }

    // Evaluate only complete and continuous windows.
    if (windowEnd - windowStart + 1 === requiredIntervals && windowSum > bestSum + 1e-9) {
      bestSum = windowSum;
      bestStart = windowStart;
    }
  }

  if (bestStart === -1) {
    throw new AppError(
      503,
      ERROR_CODES.ENERGY_DATA_UNAVAILABLE,
      'There is not enough continuous energy data for the selected charging duration.',
    );
  }

  const firstInterval = normalizedIntervals[bestStart];

  const lastInterval = normalizedIntervals[bestStart + requiredIntervals - 1];

  const window: ChargingWindow = {
    startTime: new Date(firstInterval.from).toISOString(),
    endTime: new Date(lastInterval.to).toISOString(),
    durationHours,
    intervalCount: requiredIntervals,
    cleanEnergyPercentage: roundPercentage(bestSum / requiredIntervals),
  };

  const expectedIntervalCount = (Date.parse(range.to) - Date.parse(range.from)) / INTERVAL_MS;

  return {
    window,
    forecast: normalizedIntervals.map((interval, index) => ({
      startTime: new Date(interval.from).toISOString(),
      cleanEnergyPercentage: roundPercentage(cleanEnergyValues[index]),
    })),
    forecastCoverage: {
      from: new Date(range.from).toISOString(),
      to: new Date(range.to).toISOString(),
      intervalCount: normalizedIntervals.length,
      expectedIntervalCount,
      isComplete: normalizedIntervals.length === expectedIntervalCount,
    },
  };
}

export async function getBestChargingWindow(
  durationHours: number,
): Promise<ChargingWindowResponse> {
  const now = DateTime.utc();

  const range = getEnergyDateRange(now);

  const intervals = await getEnergyIntervals(range);

  return calculateBestChargingWindow(intervals, durationHours, now);
}
