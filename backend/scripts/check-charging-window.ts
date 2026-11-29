import { getBestChargingWindow } from '../src/services/charging-window.service.js';

import { AppError } from '../src/utils/app-error.js';

async function main(): Promise<void> {
  const results = [];

  for (let hours = 1; hours <= 6; hours++) {
    const result = await getBestChargingWindow(hours);

    results.push({
      durationHours: hours,
      startTime: result.window.startTime,
      endTime: result.window.endTime,
      intervals: result.window.intervalCount,
      cleanEnergy: `${result.window.cleanEnergyPercentage}%`,
      completeForecast: result.forecastCoverage.isComplete,
    });
  }

  console.table(results);
}

main().catch((error: unknown) => {
  if (error instanceof AppError) {
    console.error(`${error.code}: ${error.message}`);
  } else {
    console.error('Charging window diagnostics failed.');
  }

  process.exitCode = 1;
});
