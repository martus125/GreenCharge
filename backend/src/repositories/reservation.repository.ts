import { pool } from '../config/database.js';

import type {
  InsertReservationInput,
  ReservationRow,
  ReservationBookingRow,
} from '../types/reservation.types.js';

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
export async function findActiveBookingsByChargerId(
  chargerId: number,
  userId: string,
): Promise<ReservationBookingRow[]> {
  const result = await pool.query<ReservationBookingRow>(
    `
      SELECT
        charger_id,
        start_time,
        end_time,
        (user_id = $2::uuid) AS is_own_reservation
      FROM reservations
      WHERE charger_id = $1
        AND status = 'active'
        AND end_time > NOW()
      ORDER BY start_time ASC
    `,
    [chargerId, userId],
  );

  return result.rows;
}
export async function cancelReservationByIdAndUserId(
  reservationId: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query(
    `
      UPDATE reservations
      SET
        status = 'cancelled',
        cancelled_at = NOW()
      WHERE id = $1
        AND user_id = $2
        AND status = 'active'
        AND end_time > NOW()
      RETURNING id
    `,
    [reservationId, userId],
  );

  return (result.rowCount ?? 0) > 0;
}
