import { z } from 'zod';

const chargerIdSchema = z.number().int().positive().max(2147483647);

export const createReservationSchema = z.strictObject({
  chargerId: chargerIdSchema,

  startTime: z.iso
    .datetime({ offset: true })
    .refine(
      (value) => Date.parse(value) % 1_800_000 === 0 && !/\.\d*[1-9]/.test(value),
      'Start time must be on a half-hour boundary.',
    ),

  durationHours: z.number().int().min(1).max(6),
});

export const chargerParamsSchema = z.strictObject({
  chargerId: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(chargerIdSchema),
});

export const reservationParamsSchema = z.strictObject({
  reservationId: z.uuid(),
});
