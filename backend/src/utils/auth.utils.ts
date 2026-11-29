import { createHmac } from 'node:crypto';
import type { Request } from 'express';

import { AppError } from './app-error.js';
import { ERROR_CODES } from '../types/error.types.js';
import type {} from '../types/auth.types.js';

export function deriveUserId(sessionToken: string, secret: string): string {
  const hash = createHmac('sha256', secret).update(sessionToken).digest('hex');

  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    hash.slice(12, 16),
    hash.slice(16, 20),
    hash.slice(20, 32),
  ].join('-');
}
export function getAuthenticatedUserId(req: Request): string {
  if (!req.user?.userId) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, 'A valid session token is required.');
  }

  return req.user.userId;
}
