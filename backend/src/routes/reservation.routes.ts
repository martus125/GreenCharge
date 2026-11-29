import { Router } from 'express';

import { requireAuth } from '../middleware/auth.middleware.js';

import {
  createReservationController,
  getReservationsController,
  getReservationByIdController,
  cancelReservationController,
} from '../controllers/reservation.controller.js';

const router = Router();

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.use(requireAuth);

router.get('/', getReservationsController);

router.post('/', createReservationController);

router.get('/:reservationId', getReservationByIdController);

router.delete('/:reservationId', cancelReservationController);

export default router;
