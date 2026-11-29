import { Router } from 'express';

import energyRoutes from './energy.routes.js';
import chargerRoutes from './charger.routes.js';

const router = Router();

router.use('/energy', energyRoutes);
router.use('/chargers', chargerRoutes);

export default router;
