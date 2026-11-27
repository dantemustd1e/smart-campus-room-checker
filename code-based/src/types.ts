export interface Room {
  id: string;
  name: string;
  building: string;
  capacity: number;
  blocked: boolean;
}

export interface Booking {
  roomId: string;
  start: number; // minutes from 00:00, 0–1440
  end: number; // minutes from 00:00, 0–1440
  bookedBy: string;
}

export interface AvailabilityResult {
  available: boolean;
  reason: string;
}
