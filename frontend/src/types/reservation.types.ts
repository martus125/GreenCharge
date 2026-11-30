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

export interface CreateReservationInput {
  chargerId: number;
  startTime: string;
  durationHours: number;
}
export interface ReservationDraft {
  startTime: string;
  durationHours: number;
}
