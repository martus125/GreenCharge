import type { ReservationRow } from '../../src/types/reservation.types.js';

export const TEST_SESSION_SECRET = 'a'.repeat(64);

export const TEST_TOKEN_A = '550e8400-e29b-41d4-a716-446655440000';

export const TEST_TOKEN_B = '550e8400-e29b-41d4-a716-446655440001';

export const TEST_RESERVATION_ID = '7d2e815f-183a-4ae0-8e64-c321753e9c21';

export const TEST_CHARGER = {
  id: 1,
  name: 'GreenCharge 01',
  location: 'London - Central',
  power_kw: 22,
};

export function createReservationRow(overrides: Partial<ReservationRow> = {}): ReservationRow {
  return {
    id: TEST_RESERVATION_ID,
    charger_id: TEST_CHARGER.id,
    charger_name: TEST_CHARGER.name,
    charger_location: TEST_CHARGER.location,
    start_time: new Date('2099-12-01T12:00:00Z'),
    end_time: new Date('2099-12-01T15:00:00Z'),
    status: 'active',
    created_at: new Date('2099-11-29T10:00:00Z'),
    cancelled_at: null,
    ...overrides,
  };
}
