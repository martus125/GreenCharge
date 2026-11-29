import { getEnergyMix } from '../src/services/energy-mix.service.js';
import { AppError } from '../src/utils/app-error.js';

async function main(): Promise<void> {
  const result = await getEnergyMix();

  console.log(JSON.stringify(result, null, 2));

  console.table(
    result.days.map((day) => ({
      date: day.date,
      cleanEnergy: day.cleanEnergyPercentage,
      intervals: day.intervalCount,
      expected: day.expectedIntervalCount,
      coverage: `${day.coveragePercentage}%`,
      complete: day.isComplete,
    })),
  );

  console.log('Greenest complete day:', result.greenestDay);
}

main().catch((error: unknown) => {
  if (error instanceof AppError) {
    console.error(`${error.code}: ${error.message}`);
  } else {
    console.error('Energy mix diagnostics failed.');
  }

  process.exitCode = 1;
});
