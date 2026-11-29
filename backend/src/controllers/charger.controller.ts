import type { RequestHandler } from 'express';

import { getChargers } from '../services/charger.service.js';

export const getChargersController: RequestHandler = async (_req, res) => {
  const chargers = await getChargers();

  res.status(200).json({
    data: chargers,
    meta: {
      count: chargers.length,
    },
  });
};
