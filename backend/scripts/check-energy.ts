import { DateTime } from 'luxon';

import { getEnergyIntervals } from '../src/services/carbon-intensity.service.js';

import { ENERGY_TIME_ZONE, getEnergyDateRange } from '../src/utils/date.utils.js';

import { AppError } from '../src/utils/app-error.js';

async function main(): Promise<void> {
  const range = getEnergyDateRange();

  const intervals = await getEnergyIntervals(range);

  console.log('Requested range:', range);

  console.log('Received intervals:', intervals.length);

  console.log('First interval starts:', intervals.at(0)?.from);

  console.log('Last interval ends:', intervals.at(-1)?.to);

  const dailyCounts: Record<string, number> = {};

  for (const interval of intervals) {
    const date = DateTime.fromISO(interval.from).setZone(ENERGY_TIME_ZONE).toISODate();

    if (date) {
      dailyCounts[date] = (dailyCounts[date] ?? 0) + 1;
    }
  }

  console.table(dailyCounts);
}

main().catch((error: unknown) => {
  if (error instanceof AppError) {
    console.error(`${error.code}: ${error.message}`);
  } else {
    console.error('Energy diagnostics failed.');
  }

  process.exitCode = 1;
});
