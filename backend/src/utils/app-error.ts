import type { ErrorCode, ErrorDetail } from '../types/error.types.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: ErrorDetail[],
  ) {
    super(message);

    this.name = 'AppError';
  }
}
