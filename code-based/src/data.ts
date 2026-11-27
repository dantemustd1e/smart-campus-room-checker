import type { Room, Booking } from './types';
import type { ContractBooking } from './lib/contract';

// Fictional sample data — Smart Campus Room Availability
export const SAMPLE_ROOMS: Room[] = [
  { id: 'R001', name: 'Lecture Hall A', building: 'North Wing', capacity: 120, blocked: false },
  { id: 'R002', name: 'Seminar Room B', building: 'North Wing', capacity: 30, blocked: false },
  { id: 'R003', name: 'Computer Lab C', building: 'South Wing', capacity: 40, blocked: true },
  { id: 'R004', name: 'Study Lounge D', building: 'East Wing', capacity: 20, blocked: false },
  { id: 'R005', name: 'Auditorium E', building: 'Central', capacity: 300, blocked: false },
];

// All times are minutes from 00:00.
export const SAMPLE_BOOKINGS: Booking[] = [
  { roomId: 'R001', start: 540, end: 630, bookedBy: 'Dr. Tanaka' },   // 09:00–10:30
  { roomId: 'R001', start: 720, end: 780, bookedBy: 'Prof. Lin' },     // 12:00–13:00
  { roomId: 'R002', start: 600, end: 660, bookedBy: 'Ms. Okafor' },    // 10:00–11:00
  { roomId: 'R004', start: 480, end: 540, bookedBy: 'Study Group 3' }, // 08:00–09:00
  { roomId: 'R004', start: 900, end: 960, bookedBy: 'Club Alpha' },    // 15:00–16:00
  { roomId: 'R005', start: 840, end: 960, bookedBy: 'Open Day' },      // 14:00–16:00
];

// P12 shared contract: every sample booking is on one fixed date far in the future.
export const REFERENCE_DATE = '2030-06-03';

const hhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function contractBookingsFor(roomId: string): ContractBooking[] {
  return SAMPLE_BOOKINGS.filter((b) => b.roomId === roomId).map((b) => ({
    start: `${REFERENCE_DATE}T${hhmm(b.start)}`,
    end: `${REFERENCE_DATE}T${hhmm(b.end)}`,
    bookedBy: b.bookedBy,
  }));
}
