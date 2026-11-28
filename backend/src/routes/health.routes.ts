import { Router } from 'express';
import { checkDatabaseConnection } from '../config/database.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    await checkDatabaseConnection();

    res.status(200).json({
      status: 'ok',
      service: 'GreenCharge API',
      database: 'connected',
    });
  } catch (error) {
    console.error('Database connection failed:', error);

    res.status(503).json({
      status: 'error',
      service: 'GreenCharge API',
      database: 'unavailable',
    });
  }
});

export default router;