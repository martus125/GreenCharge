import { expect, it } from 'vitest';
import { getForecastPoints } from '../src/utils/forecast.utils';
import type { ChargingWindowResponse } from '../src/types/energy.types';

it('keeps repeated local times separate and marks unavailable half-hours as gaps', () => {
  const from = '2027-10-31T01:00:00+01:00';
  const to = '2027-10-31T02:00:00+00:00';
  const result: ChargingWindowResponse = {
    window: {
      startTime: '2027-10-31T01:00:00+00:00',
      endTime: to,
      durationHours: 1,
      cleanEnergyPercentage: 50,
      intervalCount: 2,
    },
    forecastCoverage: { from, to, intervalCount: 3, expectedIntervalCount: 4, isComplete: false },
    forecast: [
      { startTime: from, cleanEnergyPercentage: 0 },
      { startTime: '2027-10-31T01:00:00+00:00', cleanEnergyPercentage: 45 },
      { startTime: '2027-10-31T01:30:00+00:00', cleanEnergyPercentage: 55 },
    ],
  };
  const points = getForecastPoints(result);
  expect(points.map(({ share }) => share)).toEqual([0, 0, null, 45, 55, 55]);
  expect(points.map(({ time }) => new Date(time).toISOString())).toEqual([
    '2027-10-31T00:00:00.000Z',
    '2027-10-31T00:29:59.999Z',
    '2027-10-31T00:30:00.000Z',
    '2027-10-31T01:00:00.000Z',
    '2027-10-31T01:30:00.000Z',
    '2027-10-31T01:59:59.999Z',
  ]);
});
