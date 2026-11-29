import { findAllChargers, findChargerById } from '../repositories/charger.repository.js';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

import type { Charger, ChargerRow } from '../types/charger.types.js';

function mapCharger(row: ChargerRow): Charger {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    powerKw: row.power_kw,
  };
}

export async function getChargers(): Promise<Charger[]> {
  const chargers = await findAllChargers();

  return chargers.map(mapCharger);
}

export async function getChargerById(chargerId: number): Promise<Charger> {
  const charger = await findChargerById(chargerId);

  if (!charger) {
    throw new AppError(
      404,
      ERROR_CODES.CHARGER_NOT_FOUND,
      'The requested charging station was not found.',
    );
  }

  return mapCharger(charger);
}
