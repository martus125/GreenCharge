import { z } from 'zod';

const chargerIdSchema = z.number().int().positive().max(2147483647);

export const createReservationSchema = z.strictObject({
  chargerId: chargerIdSchema,

  startTime: z.iso.datetime({
    offset: true,
  }),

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
