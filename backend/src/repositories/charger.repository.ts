import { pool } from '../config/database.js';
import type { ChargerRow } from '../types/charger.types.js';

export async function findAllChargers(): Promise<ChargerRow[]> {
  const result = await pool.query<ChargerRow>(`
    SELECT id, name, location, power_kw
    FROM chargers
    ORDER BY id ASC
  `);

  return result.rows;
}

export async function findChargerById(chargerId: number): Promise<ChargerRow | null> {
  const result = await pool.query<ChargerRow>(
    `
      SELECT id, name, location, power_kw
      FROM chargers
      WHERE id = $1
    `,
    [chargerId],
  );

  return result.rows[0] ?? null;
}
