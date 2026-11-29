import type { RequestHandler } from 'express';
import { z } from 'zod';

import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';
import { deriveUserId } from '../utils/auth.utils.js';

import type {} from '../types/auth.types.js';

const sessionTokenSchema = z.uuidv4();

export const requireAuth: RequestHandler = (req, res, next) => {
  const authorization = req.get('Authorization');

  const match = authorization?.match(/^Bearer ([^\s]+)$/i);

  const validation = sessionTokenSchema.safeParse(match?.[1]);

  if (!validation.success) {
    res.setHeader('WWW-Authenticate', 'Bearer');

    next(new AppError(401, ERROR_CODES.UNAUTHORIZED, 'A valid session token is required.'));

    return;
  }

  if (!/^[a-f0-9]{64}$/i.test(env.sessionSecret)) {
    next(new AppError(500, ERROR_CODES.INTERNAL_SERVER_ERROR, 'An unexpected error occurred.'));

    return;
  }

  req.user = {
    userId: deriveUserId(validation.data.toLowerCase(), env.sessionSecret),
  };

  next();
};
