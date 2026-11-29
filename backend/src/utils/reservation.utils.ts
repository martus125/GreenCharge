import { DateTime } from 'luxon';

import { AppError } from './app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

export interface ReservationPeriod {
  startTime: Date;
  endTime: Date;
}

export function calculateReservationPeriod(
  startTime: string,
  durationHours: number,
  now: DateTime = DateTime.utc(),
): ReservationPeriod {
  const start = DateTime.fromISO(startTime, {
    setZone: true,
  }).toUTC();

  if (!start.isValid) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid reservation start time.', [
      {
        field: 'startTime',
        message: 'Provide a valid ISO 8601 date and time.',
      },
    ]);
  }

  if (start.toMillis() <= now.toMillis()) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'The reservation must start in the future.',
      [
        {
          field: 'startTime',
          message: 'Select a future date and time.',
        },
      ],
    );
  }

  if (!Number.isInteger(durationHours) || durationHours < 1 || durationHours > 6) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Reservation duration must be between 1 and 6 whole hours.',
      [
        {
          field: 'durationHours',
          message: 'Provide a whole number between 1 and 6.',
        },
      ],
    );
  }

  const end = start.plus({
    hours: durationHours,
  });

  if (!end.isValid) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid reservation end time.');
  }

  return {
    startTime: start.toJSDate(),
    endTime: end.toJSDate(),
  };
}
