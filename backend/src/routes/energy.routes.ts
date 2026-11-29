import { Router } from 'express';

import {
  getEnergyMixController,
  getBestChargingWindowController,
} from '../controllers/energy.controller.js';

const router = Router();

router.get('/mix', getEnergyMixController);

router.get('/best-window', getBestChargingWindowController);

export default router;
