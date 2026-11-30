import { Router } from 'express';

import { checkDatabaseConnection } from '../config/database.js';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

const router = Router();

router.get('/live', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'GreenCharge API' });
});

router.get(['/', '/ready'], async (_req, res) => {
  try {
    await checkDatabaseConnection();
  } catch {
    throw new AppError(
      503,
      ERROR_CODES.DATABASE_UNAVAILABLE,
      'The service is temporarily unavailable.',
    );
  }

  res.status(200).json({
    status: 'ok',
    service: 'GreenCharge API',
    database: 'connected',
  });
});

export default router;
