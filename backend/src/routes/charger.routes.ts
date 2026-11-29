import { Router } from 'express';

import { requireAuth } from '../middleware/auth.middleware.js';

import {
  getChargersController,
  getChargerReservationsController,
} from '../controllers/charger.controller.js';

const router = Router();

router.get('/', getChargersController);

router.get(
  '/:chargerId/reservations',
  (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  },
  requireAuth,
  getChargerReservationsController,
);

export default router;
