import type { RequestHandler } from 'express';

import {
  createReservation,
  getUserReservations,
  getUserReservationById,
  cancelUserReservation,
} from '../services/reservation.service.js';

import {
  createReservationSchema,
  reservationParamsSchema,
} from '../validators/reservation.schemas.js';

import { validateInput } from '../utils/validation.utils.js';
import { getAuthenticatedUserId } from '../utils/auth.utils.js';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

export const createReservationController: RequestHandler = async (req, res) => {
  const userId = getAuthenticatedUserId(req);

  if (!req.is('application/json')) {
    throw new AppError(
      415,
      ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
      'Content-Type must be application/json.',
    );
  }

  const input = validateInput(createReservationSchema, req.body, 'Invalid reservation data.');

  const reservation = await createReservation(userId, input);

  res.location(`/api/v1/reservations/${reservation.id}`).status(201).json({
    data: reservation,
  });
};

export const getReservationsController: RequestHandler = async (req, res) => {
  const userId = getAuthenticatedUserId(req);

  const reservations = await getUserReservations(userId);

  res.status(200).json({
    data: reservations,
    meta: {
      count: reservations.length,
    },
  });
};

export const getReservationByIdController: RequestHandler = async (req, res) => {
  const userId = getAuthenticatedUserId(req);

  const { reservationId } = validateInput(
    reservationParamsSchema,
    req.params,
    'Invalid reservation identifier.',
  );

  const reservation = await getUserReservationById(userId, reservationId);

  res.status(200).json({
    data: reservation,
  });
};

export const cancelReservationController: RequestHandler = async (req, res) => {
  const userId = getAuthenticatedUserId(req);

  const { reservationId } = validateInput(
    reservationParamsSchema,
    req.params,
    'Invalid reservation identifier.',
  );

  await cancelUserReservation(userId, reservationId);

  res.status(204).end();
};
