export interface Charger {
  id: number;
  name: string;
  location: string;
  powerKw: number;
}

export interface ChargerBooking {
  chargerId: number;
  startTime: string;
  endTime: string;
  isOwnReservation: boolean;
}
