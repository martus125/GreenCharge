import { z } from 'zod';

import { AppError } from './app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

export function validateInput<T>(
  schema: z.ZodType<T>,
  input: unknown,
  message = 'Invalid request data.',
): T {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      message,
      result.error.issues.map((issue) => ({
        field: issue.path.map(String).join('.') || 'request',
        message: issue.message,
      })),
    );
  }

  return result.data;
}
