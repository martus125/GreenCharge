import { describe, expect, it } from 'vitest';

import {
  calculateCleanEnergyPercentage,
  normalizeIntervals,
  roundPercentage,
} from '../../src/utils/energy.utils.js';

import type { EnergyDateRange, EnergyInterval } from '../../src/types/energy.types.js';

describe('calculateCleanEnergyPercentage', () => {
  it('should calculate the total percentage of clean energy sources', () => {
    const sources = [
      { fuel: 'wind', perc: 40 },
      { fuel: 'nuclear', perc: 15 },
      { fuel: 'biomass', perc: 5 },
      { fuel: 'hydro', perc: 3 },
      { fuel: 'solar', perc: 7 },
      { fuel: 'gas', perc: 20 },
      { fuel: 'coal', perc: 10 },
    ];

    expect(calculateCleanEnergyPercentage(sources)).toBe(70);
  });

  it('should return zero when no clean energy sources are present', () => {
    const sources = [
      { fuel: 'gas', perc: 60 },
      { fuel: 'coal', perc: 20 },
      { fuel: 'imports', perc: 15 },
      { fuel: 'other', perc: 5 },
    ];

    expect(calculateCleanEnergyPercentage(sources)).toBe(0);
  });

  it('should return 100 when all energy comes from clean sources', () => {
    const sources = [
      { fuel: 'wind', perc: 60 },
      { fuel: 'nuclear', perc: 20 },
      { fuel: 'solar', perc: 20 },
    ];

    expect(calculateCleanEnergyPercentage(sources)).toBe(100);
  });

  it('should return zero for an empty array', () => {
    expect(calculateCleanEnergyPercentage([])).toBe(0);
  });

  it('should correctly handle decimal percentages', () => {
    const sources = [
      { fuel: 'wind', perc: 37.25 },
      { fuel: 'nuclear', perc: 15.12 },
      { fuel: 'biomass', perc: 8.43 },
      { fuel: 'gas', perc: 39.2 },
    ];

    expect(calculateCleanEnergyPercentage(sources)).toBeCloseTo(60.8, 8);
  });

  it('should ignore unknown energy sources', () => {
    const sources = [
      { fuel: 'wind', perc: 40 },
      { fuel: 'unknown', perc: 60 },
    ];

    expect(calculateCleanEnergyPercentage(sources)).toBe(40);
  });
});

describe('roundPercentage', () => {
  it('should round a percentage up to two decimal places', () => {
    expect(roundPercentage(67.536)).toBe(67.54);
  });

  it('should round a percentage down to two decimal places', () => {
    expect(roundPercentage(67.534)).toBe(67.53);
  });

  it('should preserve whole numbers', () => {
    expect(roundPercentage(100)).toBe(100);
  });

  it('should preserve zero', () => {
    expect(roundPercentage(0)).toBe(0);
  });
});

describe('normalizeIntervals', () => {
  const range: EnergyDateRange = {
    from: '2026-12-01T00:00Z',
    to: '2026-12-02T00:00Z',
  };

  function createInterval(from: string, to: string, cleanPercentage = 60): EnergyInterval {
    return {
      from,
      to,
      generationmix: [
        { fuel: 'wind', perc: cleanPercentage },
        { fuel: 'gas', perc: 100 - cleanPercentage },
      ],
    };
  }

  it('should preserve valid intervals', () => {
    const intervals = [
      createInterval('2026-12-01T00:00Z', '2026-12-01T00:30Z'),
      createInterval('2026-12-01T00:30Z', '2026-12-01T01:00Z'),
    ];

    expect(normalizeIntervals(intervals, range)).toEqual(intervals);
  });

  it('should sort intervals chronologically', () => {
    const first = createInterval('2026-12-01T00:00Z', '2026-12-01T00:30Z');

    const second = createInterval('2026-12-01T00:30Z', '2026-12-01T01:00Z');

    expect(normalizeIntervals([second, first], range)).toEqual([first, second]);
  });

  it('should remove duplicate intervals', () => {
    const interval = createInterval('2026-12-01T00:00Z', '2026-12-01T00:30Z');

    expect(normalizeIntervals([interval, interval], range)).toHaveLength(1);
  });

  it('should keep the latest occurrence of a duplicate interval', () => {
    const first = createInterval('2026-12-01T00:00Z', '2026-12-01T00:30Z', 40);

    const updated = createInterval('2026-12-01T00:00Z', '2026-12-01T00:30Z', 70);

    expect(normalizeIntervals([first, updated], range)).toEqual([updated]);
  });

  it('should exclude intervals before the requested range', () => {
    const interval = createInterval('2026-11-30T23:30Z', '2026-12-01T00:00Z');

    expect(normalizeIntervals([interval], range)).toEqual([]);
  });

  it('should exclude intervals after the requested range', () => {
    const interval = createInterval('2026-12-02T00:00Z', '2026-12-02T00:30Z');

    expect(normalizeIntervals([interval], range)).toEqual([]);
  });

  it('should exclude intervals with an invalid duration', () => {
    const interval = createInterval('2026-12-01T00:00Z', '2026-12-01T01:00Z');

    expect(normalizeIntervals([interval], range)).toEqual([]);
  });

  it('should exclude intervals not aligned to 30-minute boundaries', () => {
    const interval = createInterval('2026-12-01T00:15Z', '2026-12-01T00:45Z');

    expect(normalizeIntervals([interval], range)).toEqual([]);
  });

  it('should exclude intervals with invalid dates', () => {
    const interval = createInterval('invalid-date', '2026-12-01T00:30Z');

    expect(normalizeIntervals([interval], range)).toEqual([]);
  });

  it('should accept an interval ending exactly at the range boundary', () => {
    const interval = createInterval('2026-12-01T23:30Z', '2026-12-02T00:00Z');

    expect(normalizeIntervals([interval], range)).toEqual([interval]);
  });

  it('should preserve gaps without generating artificial data', () => {
    const first = createInterval('2026-12-01T00:00Z', '2026-12-01T00:30Z');

    const second = createInterval('2026-12-01T01:00Z', '2026-12-01T01:30Z');

    expect(normalizeIntervals([first, second], range)).toEqual([first, second]);
  });

  it('should return an empty array when no intervals are provided', () => {
    expect(normalizeIntervals([], range)).toEqual([]);
  });

  it('should not modify the original array', () => {
    const first = createInterval('2026-12-01T00:00Z', '2026-12-01T00:30Z');

    const second = createInterval('2026-12-01T00:30Z', '2026-12-01T01:00Z');

    const intervals = [second, first];

    normalizeIntervals(intervals, range);

    expect(intervals).toEqual([second, first]);
  });
});
