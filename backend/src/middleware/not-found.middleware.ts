import type { RequestHandler } from 'express';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

export const notFoundMiddleware: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, ERROR_CODES.NOT_FOUND, 'The requested resource was not found.'));
};
