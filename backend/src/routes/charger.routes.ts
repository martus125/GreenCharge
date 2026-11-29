import { Router } from 'express';

import { getChargersController } from '../controllers/charger.controller.js';

const router = Router();

router.get('/', getChargersController);

export default router;
