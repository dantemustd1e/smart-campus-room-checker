import type { Room, Booking, AvailabilityResult } from '../types';
import { fmt } from './format';

export const MAX_BOOKING_MINUTES = 120;
export const MIN_TIME = 0;
export const MAX_TIME = 1440;

/** Two intervals overlap when one starts strictly before the other ends
 *  and vice-versa. Touching endpoints (A.end === B.start) are allowed. */
function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function checkAvailability(
  room: Room | undefined,
  start: number,
  end: number,
  currentTime: number,
  bookings: Booking[]
): AvailabilityResult {
  if (!room) {
    return { available: false, reason: 'Please select a room.' };
  }

  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return { available: false, reason: 'Please enter a valid start and end time.' };
  }

  // AC1: 0 ≤ start < end ≤ 1440 and start must be after current time
  if (start < MIN_TIME || end > MAX_TIME) {
    return { available: false, reason: 'Time must be within 00:00–24:00 (0–1440 minutes).' };
  }
  if (start >= end) {
    return { available: false, reason: 'Start time must be earlier than end time.' };
  }
  if (start <= currentTime) {
    return { available: false, reason: 'Start time must be after the current time.' };
  }

  // AC2: reject bookings longer than 120 minutes
  if (end - start > MAX_BOOKING_MINUTES) {
    return { available: false, reason: 'Bookings cannot exceed 120 minutes.' };
  }

  // AC3: reject when the room is blocked
  if (room.blocked) {
    return { available: false, reason: 'This room is currently blocked for maintenance.' };
  }

  // AC4: reject overlapping intervals (touching endpoints allowed)
  const roomBookings = bookings.filter((b) => b.roomId === room.id);
  for (const booking of roomBookings) {
    if (intervalsOverlap(start, end, booking.start, booking.end)) {
      return {
        available: false,
        reason: `Overlaps an existing booking (${fmt(booking.start)}–${fmt(booking.end)}, ${booking.bookedBy}).`,
      };
    }
  }

  // AC5: available — existing booking data is unchanged (read-only check)
  return { available: true, reason: 'Room is available for the selected interval.' };
}
