import { z } from 'zod';
import { DateTime } from 'luxon';

const utcDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/)
  .refine((value) => DateTime.fromISO(value).isValid, 'Invalid UTC date.');

const energySourceSchema = z.object({
  fuel: z.string().min(1),
  perc: z.number().min(0).max(100),
});

const energyIntervalSchema = z.object({
  from: utcDateSchema,
  to: utcDateSchema,

  generationmix: z
    .array(energySourceSchema)
    .min(1)
    .refine(
      (sources) => new Set(sources.map((source) => source.fuel)).size === sources.length,
      'Duplicate energy sources.',
    ),
});

export const energyApiResponseSchema = z.object({
  data: z.array(energyIntervalSchema),
});
export const chargingWindowQuerySchema = z.strictObject({
  hours: z
    .string()
    .regex(/^[1-6]$/, {
      message: 'Charging duration must be a whole number between 1 and 6 hours.',
    })
    .transform(Number),
});
