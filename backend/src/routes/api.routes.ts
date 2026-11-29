import { Router } from 'express';

import energyRoutes from './energy.routes.js';
import chargerRoutes from './charger.routes.js';
import reservationRoutes from './reservation.routes.js';

const router = Router();

router.use('/energy', energyRoutes);
router.use('/chargers', chargerRoutes);
router.use('/reservations', reservationRoutes);

export default router;
