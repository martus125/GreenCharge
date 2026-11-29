import { pool } from '../config/database.js';

import type { InsertReservationInput, ReservationRow } from '../types/reservation.types.js';

export async function insertReservation(input: InsertReservationInput): Promise<ReservationRow> {
  const result = await pool.query<ReservationRow>(
    `
      WITH inserted_reservation AS (
        INSERT INTO reservations (
          charger_id,
          user_id,
          start_time,
          end_time
        )
        VALUES ($1, $2, $3, $4)
        RETURNING
          id,
          charger_id,
          start_time,
          end_time,
          status,
          created_at,
          cancelled_at
      )
      SELECT
        r.id,
        r.charger_id,
        c.name AS charger_name,
        c.location AS charger_location,
        r.start_time,
        r.end_time,
        r.status,
        r.created_at,
        r.cancelled_at
      FROM inserted_reservation r
      JOIN chargers c ON c.id = r.charger_id
    `,
    [input.chargerId, input.userId, input.startTime, input.endTime],
  );

  const reservation = result.rows[0];

  if (!reservation) {
    throw new Error('Reservation insertion failed.');
  }

  return reservation;
}
export async function findReservationsByUserId(userId: string): Promise<ReservationRow[]> {
  const result = await pool.query<ReservationRow>(
    `
      SELECT
        r.id,
        r.charger_id,
        c.name AS charger_name,
        c.location AS charger_location,
        r.start_time,
        r.end_time,
        r.status,
        r.created_at,
        r.cancelled_at
      FROM reservations r
      JOIN chargers c ON c.id = r.charger_id
      WHERE r.user_id = $1
      ORDER BY r.start_time DESC, r.id ASC
    `,
    [userId],
  );

  return result.rows;
}

export async function findReservationByIdAndUserId(
  reservationId: string,
  userId: string,
): Promise<ReservationRow | null> {
  const result = await pool.query<ReservationRow>(
    `
      SELECT
        r.id,
        r.charger_id,
        c.name AS charger_name,
        c.location AS charger_location,
        r.start_time,
        r.end_time,
        r.status,
        r.created_at,
        r.cancelled_at
      FROM reservations r
      JOIN chargers c ON c.id = r.charger_id
      WHERE r.id = $1
        AND r.user_id = $2
    `,
    [reservationId, userId],
  );

  return result.rows[0] ?? null;
}
