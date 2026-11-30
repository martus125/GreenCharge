import type { ChargingWindowResponse } from '../types/energy.types';

export const FORECAST_INTERVAL_MS = 30 * 60 * 1000;

export function getForecastPoints({ forecast, forecastCoverage }: ChargingWindowResponse) {
  const shares = new Map(
    forecast?.map((interval) => [Date.parse(interval.startTime), interval.cleanEnergyPercentage]),
  );
  const end = Date.parse(forecastCoverage.to);
  const points: { time: number; share: number | null }[] = [];
  for (let time = Date.parse(forecastCoverage.from); time < end; time += FORECAST_INTERVAL_MS) {
    const share = shares.get(time) ?? null;
    points.push({ time, share });
    if (share !== null && !shares.has(time + FORECAST_INTERVAL_MS)) {
      // Draw the last interval in each run up to the next boundary, without filling the gap.
      points.push({ time: time + FORECAST_INTERVAL_MS - 1, share });
    }
  }
  return points;
}
