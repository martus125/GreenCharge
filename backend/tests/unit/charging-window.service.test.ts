import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';

import { calculateBestChargingWindow } from '../../src/services/charging-window.service.js';

import { createEnergyIntervals, createFullDay } from '../fixtures/energy.fixtures.js';

import { AppError } from '../../src/utils/app-error.js';
import { ERROR_CODES } from '../../src/types/error.types.js';

const today = DateTime.fromISO('2026-12-01T00:00:00Z');
const tomorrow = today.plus({ days: 1 });

describe('calculateBestChargingWindow', () => {
  it('should find the window with the highest average clean energy percentage', () => {
    const intervals = createEnergyIntervals(tomorrow, [20, 40, 80, 90, 100, 60, 30, 10]);

    const result = calculateBestChargingWindow(intervals, 2, today);

    expect(result.window.startTime).toBe('2026-12-02T01:00:00.000Z');

    expect(result.window.endTime).toBe('2026-12-02T03:00:00.000Z');

    expect(result.window.cleanEnergyPercentage).toBe(82.5);
    expect(result.window.durationHours).toBe(2);
    expect(result.window.intervalCount).toBe(4);
  });

  it.each([1, 2, 3, 4, 5, 6])('should support a charging duration of %i hours', (hours) => {
    const intervals = createFullDay(tomorrow, 80);

    const result = calculateBestChargingWindow(intervals, hours, today);

    expect(result.window.durationHours).toBe(hours);
    expect(result.window.intervalCount).toBe(hours * 2);
    expect(result.window.cleanEnergyPercentage).toBe(80);

    const duration = Date.parse(result.window.endTime) - Date.parse(result.window.startTime);

    expect(duration).toBe(hours * 60 * 60 * 1000);
  });

  it('should allow charging windows crossing midnight', () => {
    const start = tomorrow.plus({ hours: 22 });

    const intervals = createEnergyIntervals(start, [20, 40, 90, 100, 100, 90, 40, 20]);

    const result = calculateBestChargingWindow(intervals, 2, today);

    expect(result.window.startTime).toBe('2026-12-02T23:00:00.000Z');

    expect(result.window.endTime).toBe('2026-12-03T01:00:00.000Z');

    expect(result.window.cleanEnergyPercentage).toBe(95);
  });

  it('should choose the earliest window when scores are equal', () => {
    const intervals = createEnergyIntervals(tomorrow, [80, 80, 80, 80, 80, 80]);

    const result = calculateBestChargingWindow(intervals, 2, today);

    expect(result.window.startTime).toBe('2026-12-02T00:00:00.000Z');
  });

  it('should not create windows across missing intervals', () => {
    const intervals = [
      ...createEnergyIntervals(tomorrow, [100, 100, 100]),
      ...createEnergyIntervals(tomorrow.plus({ hours: 3 }), [60, 60, 60, 60]),
    ];

    const result = calculateBestChargingWindow(intervals, 2, today);

    expect(result.window.startTime).toBe('2026-12-02T03:00:00.000Z');

    expect(result.window.cleanEnergyPercentage).toBe(60);
  });

  it('should return forecast coverage for incomplete data', () => {
    const intervals = createFullDay(tomorrow, 70);

    const result = calculateBestChargingWindow(intervals, 3, today);

    expect(result.forecastCoverage.intervalCount).toBe(48);
    expect(result.forecastCoverage.expectedIntervalCount).toBe(96);

    expect(result.forecastCoverage.isComplete).toBe(false);
  });

  it('should identify complete forecast coverage', () => {
    const intervals = [
      ...createFullDay(tomorrow, 70),
      ...createFullDay(tomorrow.plus({ days: 1 }), 80),
    ];

    const result = calculateBestChargingWindow(intervals, 3, today);

    expect(result.forecastCoverage.intervalCount).toBe(96);
    expect(result.forecastCoverage.expectedIntervalCount).toBe(96);

    expect(result.forecastCoverage.isComplete).toBe(true);
  });

  it('should throw an error when no intervals are available', () => {
    expect(() => calculateBestChargingWindow([], 3, today)).toThrow(AppError);

    expect(() => calculateBestChargingWindow([], 3, today)).toThrow(
      expect.objectContaining({
        statusCode: 503,
        code: ERROR_CODES.ENERGY_DATA_UNAVAILABLE,
      }),
    );
  });

  it('should throw an error when there are not enough continuous intervals', () => {
    const intervals = createEnergyIntervals(tomorrow, [90, 95, 100]);

    expect(() => calculateBestChargingWindow(intervals, 2, today)).toThrow(
      expect.objectContaining({
        statusCode: 503,
        code: ERROR_CODES.ENERGY_DATA_UNAVAILABLE,
      }),
    );
  });

  it.each([0, -1, 7, 2.5, NaN, Infinity])(
    'should reject an invalid charging duration: %s',
    (hours) => {
      const intervals = createFullDay(tomorrow, 80);

      expect(() => calculateBestChargingWindow(intervals, hours, today)).toThrow(
        expect.objectContaining({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
        }),
      );
    },
  );

  it('should exclude intervals belonging to the current day', () => {
    const intervals = [...createFullDay(today, 100), ...createFullDay(tomorrow, 60)];

    const result = calculateBestChargingWindow(intervals, 2, today);

    expect(result.window.startTime).toBe('2026-12-02T00:00:00.000Z');

    expect(result.window.cleanEnergyPercentage).toBe(60);
  });

  it('should exclude intervals outside the two-day charging range', () => {
    const intervals = [
      ...createFullDay(tomorrow, 60),
      ...createFullDay(tomorrow.plus({ days: 2 }), 100),
    ];

    const result = calculateBestChargingWindow(intervals, 2, today);

    expect(result.window.cleanEnergyPercentage).toBe(60);
    expect(result.forecastCoverage.intervalCount).toBe(48);
  });

  it('should handle unsorted and duplicate intervals', () => {
    const intervals = createEnergyIntervals(tomorrow, [20, 40, 90, 100]);

    const result = calculateBestChargingWindow(
      [intervals[3], intervals[1], intervals[0], intervals[2], intervals[3]],
      1,
      today,
    );

    expect(result.window.cleanEnergyPercentage).toBe(95);
    expect(result.forecastCoverage.intervalCount).toBe(4);
    expect(result.forecast).toEqual([
      { startTime: '2026-12-02T00:00:00.000Z', cleanEnergyPercentage: 20 },
      { startTime: '2026-12-02T00:30:00.000Z', cleanEnergyPercentage: 40 },
      { startTime: '2026-12-02T01:00:00.000Z', cleanEnergyPercentage: 90 },
      { startTime: '2026-12-02T01:30:00.000Z', cleanEnergyPercentage: 100 },
    ]);
  });

  it.each([
    ['2026-03-28', 94],
    ['2026-10-24', 98],
  ])('should handle daylight saving time for %s', (date, expectedCount) => {
    const now = DateTime.fromISO(date, {
      zone: 'Europe/London',
    });

    const firstDay = now.plus({ days: 1 });
    const secondDay = now.plus({ days: 2 });

    const intervals = [...createFullDay(firstDay, 80), ...createFullDay(secondDay, 70)];

    const result = calculateBestChargingWindow(intervals, 3, now);

    expect(result.forecastCoverage.expectedIntervalCount).toBe(expectedCount);

    expect(result.forecastCoverage.isComplete).toBe(true);

    expect(Date.parse(result.window.endTime) - Date.parse(result.window.startTime)).toBe(
      3 * 60 * 60 * 1000,
    );
  });

  it.each([1, 2, 3, 4, 5, 6])('should match the brute-force result for %i hours', (hours) => {
    const percentages = [20, 40, 60, 80, 95, 90, 75, 50, 30, 45, 85, 100, 90, 70, 65, 35, 55, 80];

    const intervals = createEnergyIntervals(tomorrow, percentages);

    const requiredIntervals = hours * 2;

    let bestAverage = -Infinity;
    let bestIndex = 0;

    for (let i = 0; i <= percentages.length - requiredIntervals; i++) {
      const window = percentages.slice(i, i + requiredIntervals);

      const average = window.reduce((sum, value) => sum + value, 0) / requiredIntervals;

      if (average > bestAverage) {
        bestAverage = average;
        bestIndex = i;
      }
    }

    const result = calculateBestChargingWindow(intervals, hours, today);

    expect(result.window.cleanEnergyPercentage).toBeCloseTo(bestAverage, 2);

    expect(result.window.startTime).toBe(
      tomorrow
        .plus({ minutes: bestIndex * 30 })
        .toJSDate()
        .toISOString(),
    );
  });
});
