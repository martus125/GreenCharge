export type ReservationStatus = 'active' | 'cancelled';

export interface Reservation {
  id: string;
  chargerId: number;
  chargerName: string;
  chargerLocation: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  status: ReservationStatus;
  createdAt: string;
  cancelledAt: string | null;
}

export interface ReservationRow {
  id: string;
  charger_id: number;
  charger_name: string;
  charger_location: string;
  start_time: Date;
  end_time: Date;
  status: ReservationStatus;
  created_at: Date;
  cancelled_at: Date | null;
}

export interface CreateReservationInput {
  chargerId: number;
  startTime: string;
  durationHours: number;
}

export interface ReservationBooking {
  chargerId: number;
  startTime: string;
  endTime: string;
  isOwnReservation: boolean;
}

export interface ReservationBookingRow {
  charger_id: number;
  start_time: Date;
  end_time: Date;
  is_own_reservation: boolean;
}
export interface InsertReservationInput {
  chargerId: number;
  userId: string;
  startTime: Date;
  endTime: Date;
}
