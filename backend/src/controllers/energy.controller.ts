import type { RequestHandler } from 'express';

import { getEnergyMix } from '../services/energy-mix.service.js';

import { getBestChargingWindow } from '../services/charging-window.service.js';

import { chargingWindowQuerySchema } from '../validators/energy.schemas.js';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

export const getEnergyMixController: RequestHandler = async (_req, res) => {
  const result = await getEnergyMix();

  res.status(200).json({
    data: result,
  });
};

export const getBestChargingWindowController: RequestHandler = async (req, res) => {
  const validation = chargingWindowQuerySchema.safeParse(req.query);

  if (!validation.success) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid charging window parameters.', [
      {
        field: 'hours',
        message: 'Provide a single whole number between 1 and 6 using the hours parameter.',
      },
    ]);
  }

  const result = await getBestChargingWindow(validation.data.hours);

  res.status(200).json({
    data: result,
  });
};
