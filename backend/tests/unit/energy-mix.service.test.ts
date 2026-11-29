import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';

import {
  calculateDailyEnergyMix,
  calculateEnergyMix,
} from '../../src/services/energy-mix.service.js';

import { createEnergyIntervals, createFullDay } from '../fixtures/energy.fixtures.js';

import type { EnergyInterval } from '../../src/types/energy.types.js';

const today = DateTime.fromISO('2026-12-01T00:00:00Z', { zone: 'Europe/London' });

describe('calculateDailyEnergyMix', () => {
  it('should calculate average energy source percentages', () => {
    const intervals = createEnergyIntervals(today, [40, 60, 80, 100]);

    const result = calculateDailyEnergyMix(intervals, today);

    expect(result.sources).toEqual([
      { fuel: 'wind', perc: 70 },
      { fuel: 'gas', perc: 30 },
    ]);

    expect(result.cleanEnergyPercentage).toBe(70);
  });

  it('should identify a complete day', () => {
    const intervals = createFullDay(today, 75);

    const result = calculateDailyEnergyMix(intervals, today);

    expect(result.intervalCount).toBe(48);
    expect(result.expectedIntervalCount).toBe(48);
    expect(result.coveragePercentage).toBe(100);
    expect(result.isComplete).toBe(true);
    expect(result.cleanEnergyPercentage).toBe(75);
  });

  it('should calculate partial forecast coverage', () => {
    const intervals = createEnergyIntervals(today, Array(24).fill(80));

    const result = calculateDailyEnergyMix(intervals, today);

    expect(result.intervalCount).toBe(24);
    expect(result.expectedIntervalCount).toBe(48);
    expect(result.coveragePercentage).toBe(50);
    expect(result.isComplete).toBe(false);
    expect(result.cleanEnergyPercentage).toBe(80);
  });

  it('should return null when no data is available', () => {
    const result = calculateDailyEnergyMix([], today);

    expect(result.sources).toEqual([]);
    expect(result.cleanEnergyPercentage).toBeNull();
    expect(result.intervalCount).toBe(0);
    expect(result.coveragePercentage).toBe(0);
    expect(result.isComplete).toBe(false);
    expect(result.availableUntil).toBeNull();
  });

  it('should return the latest available interval end', () => {
    const intervals = createEnergyIntervals(today, [40, 60, 80]);

    const result = calculateDailyEnergyMix(intervals, today);

    expect(result.availableUntil).toBe('2026-12-01T01:30:00.000Z');
  });

  it('should exclude intervals from other days', () => {
    const intervals = [
      ...createFullDay(today.minus({ days: 1 }), 20),
      ...createFullDay(today, 60),
      ...createFullDay(today.plus({ days: 1 }), 90),
    ];

    const result = calculateDailyEnergyMix(intervals, today);

    expect(result.intervalCount).toBe(48);
    expect(result.cleanEnergyPercentage).toBe(60);
  });

  it('should treat an absent energy source as zero', () => {
    const intervals: EnergyInterval[] = [
      {
        from: '2026-12-01T00:00:00Z',
        to: '2026-12-01T00:30:00Z',
        generationmix: [
          { fuel: 'wind', perc: 60 },
          { fuel: 'gas', perc: 40 },
        ],
      },
      {
        from: '2026-12-01T00:30:00Z',
        to: '2026-12-01T01:00:00Z',
        generationmix: [{ fuel: 'gas', perc: 100 }],
      },
    ];

    const result = calculateDailyEnergyMix(intervals, today);

    expect(result.sources).toEqual([
      { fuel: 'gas', perc: 70 },
      { fuel: 'wind', perc: 30 },
    ]);

    expect(result.cleanEnergyPercentage).toBe(30);
  });

  it('should expect 46 intervals on the spring DST transition', () => {
    const day = DateTime.fromISO('2026-03-29', { zone: 'Europe/London' });

    const intervals = createFullDay(day, 70);

    const result = calculateDailyEnergyMix(intervals, day);

    expect(result.expectedIntervalCount).toBe(46);
    expect(result.intervalCount).toBe(46);
    expect(result.isComplete).toBe(true);
  });

  it('should expect 50 intervals on the autumn DST transition', () => {
    const day = DateTime.fromISO('2026-10-25', { zone: 'Europe/London' });

    const intervals = createFullDay(day, 70);

    const result = calculateDailyEnergyMix(intervals, day);

    expect(result.expectedIntervalCount).toBe(50);
    expect(result.intervalCount).toBe(50);
    expect(result.isComplete).toBe(true);
  });
});

describe('calculateEnergyMix', () => {
  it('should return exactly three consecutive days', () => {
    const result = calculateEnergyMix([], today);

    expect(result.days).toHaveLength(3);

    expect(result.days.map((day) => day.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);

    expect(result.timeZone).toBe('Europe/London');
  });

  it('should identify the greenest complete day', () => {
    const intervals = [
      ...createFullDay(today, 60),
      ...createFullDay(today.plus({ days: 1 }), 85),
      ...createFullDay(today.plus({ days: 2 }), 70),
    ];

    const result = calculateEnergyMix(intervals, today);

    expect(result.greenestDay).toBe('2026-12-02');
  });

  it('should exclude incomplete days from the greenest day ranking', () => {
    const intervals = [
      ...createFullDay(today, 60),
      ...createFullDay(today.plus({ days: 1 }), 75),
      ...createEnergyIntervals(today.plus({ days: 2 }), Array(24).fill(95)),
    ];

    const result = calculateEnergyMix(intervals, today);

    expect(result.days[2].cleanEnergyPercentage).toBe(95);
    expect(result.days[2].isComplete).toBe(false);

    expect(result.greenestDay).toBe('2026-12-02');
  });

  it('ranks complete days before rounding the displayed percentages', () => {
    const intervals = [
      ...createFullDay(today, 70),
      ...createFullDay(today.plus({ days: 1 }), 70.004),
    ];

    const result = calculateEnergyMix(intervals, today);

    expect(result.days.slice(0, 2).map((day) => day.cleanEnergyPercentage)).toEqual([70, 70]);
    expect(result.greenestDay).toBe('2026-12-02');
  });

  it('should choose the earliest day when percentages are equal', () => {
    const intervals = [
      ...createFullDay(today, 80),
      ...createFullDay(today.plus({ days: 1 }), 80),
      ...createFullDay(today.plus({ days: 2 }), 70),
    ];

    const result = calculateEnergyMix(intervals, today);

    expect(result.greenestDay).toBe('2026-12-01');
  });

  it('should return null when no complete days are available', () => {
    const intervals = createEnergyIntervals(today, [70, 80, 90]);

    const result = calculateEnergyMix(intervals, today);

    expect(result.greenestDay).toBeNull();
  });

  it('should remove duplicate intervals before calculating averages', () => {
    const intervals = createFullDay(today, 70);

    const result = calculateEnergyMix([...intervals, intervals[0]], today);

    expect(result.days[0].intervalCount).toBe(48);
    expect(result.days[0].coveragePercentage).toBe(100);
    expect(result.days[0].cleanEnergyPercentage).toBe(70);
  });
});
