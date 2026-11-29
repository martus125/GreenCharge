import type { RequestHandler } from 'express';

import { getChargers } from '../services/charger.service.js';

import { getChargerReservations } from '../services/reservation.service.js';

import { chargerParamsSchema } from '../validators/reservation.schemas.js';

import { validateInput } from '../utils/validation.utils.js';
import { getAuthenticatedUserId } from '../utils/auth.utils.js';

export const getChargersController: RequestHandler = async (_req, res) => {
  const chargers = await getChargers();

  res.status(200).json({
    data: chargers,
    meta: {
      count: chargers.length,
    },
  });
};

export const getChargerReservationsController: RequestHandler = async (req, res) => {
  const userId = getAuthenticatedUserId(req);

  const { chargerId } = validateInput(
    chargerParamsSchema,
    req.params,
    'Invalid charging station identifier.',
  );

  const reservations = await getChargerReservations(chargerId, userId);

  res.status(200).json({
    data: reservations,
    meta: {
      count: reservations.length,
    },
  });
};
