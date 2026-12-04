import { fmt } from './format';

/** Shared P12 contract (same for the code-based and low-code apps).
 *  Times are local "YYYY-MM-DDTHH:mm" strings without a time zone. */

export const MAX_DURATION_MINUTES = 120;

export type ContractReasonCode =
  | 'AVAILABLE'
  | 'OVERLAP'
  | 'ROOM_BLOCKED'
  | 'INVALID_START'
  | 'START_IN_PAST'
  | 'INVALID_DURATION'
  | 'DURATION_TOO_LONG';

export interface CheckRequest {
  start: string; // e.g. "2030-06-03T14:00"
  durationMinutes: number;
  blocked: boolean;
}

export interface ContractBooking {
  start: string;
  end: string;
  bookedBy: string;
}

export interface CheckResult {
  available: boolean;
  reasonCode: ContractReasonCode;
  message: string;
}

export const MESSAGES: Record<ContractReasonCode, string> = {
  AVAILABLE: 'Room is available for the selected interval.',
  OVERLAP: 'Overlaps an existing booking.',
  ROOM_BLOCKED: 'This room is blocked for maintenance.',
  INVALID_START: 'Please enter a valid start date and time.',
  START_IN_PAST: 'Start time must be in the future.',
  INVALID_DURATION: 'Duration must be a whole number of minutes greater than 0.',
  DURATION_TOO_LONG: `Duration must be ${MAX_DURATION_MINUTES} minutes or less.`,
};

/** Message for a duration above the limit: states the maximum, the entered value and the next step (AC2, AC6). */
export function durationTooLongMessage(minutes: number): string {
  return `${MESSAGES.DURATION_TOO_LONG} You entered ${minutes} minutes. Please shorten the booking.`;
}

const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Parses "YYYY-MM-DDTHH:mm" into whole minutes. Returns NaN when invalid. */
export function parseLocalDateTime(value: string): number {
  if (typeof value !== 'string') return NaN;
  const m = LOCAL_DATETIME.exec(value.trim());
  if (!m) return NaN;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const ms = Date.UTC(y, mo - 1, d, h, mi);
  const back = new Date(ms);
  if (
    back.getUTCFullYear() !== y ||
    back.getUTCMonth() !== mo - 1 ||
    back.getUTCDate() !== d ||
    back.getUTCHours() !== h ||
    back.getUTCMinutes() !== mi
  ) {
    return NaN; // e.g. 2030-02-31 or 25:00
  }
  return ms / 60000;
}

/** The browser's current local time as "YYYY-MM-DDTHH:mm". */
export function toLocalDateTime(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

export function minuteOfDay(value: string): number {
  const t = parseLocalDateTime(value);
  return Number.isFinite(t) ? ((t % 1440) + 1440) % 1440 : NaN;
}

function fail(reasonCode: ContractReasonCode): CheckResult {
  return { available: false, reasonCode, message: MESSAGES[reasonCode] };
}

export type Validation =
  | { ok: true; startMin: number; endMin: number }
  | { ok: false; result: CheckResult };

/** Layer 1 - validation (AC1, AC2, AC6). Does not look at bookings. */
export function validateRequest(req: CheckRequest, now: string): Validation {
  const startMin = parseLocalDateTime(req.start);
  const nowMin = parseLocalDateTime(now);
  if (!Number.isFinite(startMin) || !Number.isFinite(nowMin)) {
    return { ok: false, result: fail('INVALID_START') };
  }
  if (startMin <= nowMin) return { ok: false, result: fail('START_IN_PAST') };
  const d = req.durationMinutes;
  if (typeof d !== 'number' || !Number.isInteger(d) || d <= 0) {
    return { ok: false, result: fail('INVALID_DURATION') };
  }
  if (d > MAX_DURATION_MINUTES) {
    return {
      ok: false,
      result: { available: false, reasonCode: 'DURATION_TOO_LONG', message: durationTooLongMessage(d) },
    };
  }
  return { ok: true, startMin, endMin: startMin + d };
}

/** Layer 2 - availability (AC3, AC4, AC5). Read-only: bookings are never changed.
 *  Touching endpoints (new start === booking end) do not overlap. */
export function calculateAvailability(
  startMin: number,
  endMin: number,
  blocked: boolean,
  bookings: readonly ContractBooking[]
): CheckResult {
  if (blocked) return fail('ROOM_BLOCKED');
  for (const b of bookings) {
    const bStart = parseLocalDateTime(b.start);
    const bEnd = parseLocalDateTime(b.end);
    if (startMin < bEnd && bStart < endMin) {
      return {
        available: false,
        reasonCode: 'OVERLAP',
        message: `Overlaps an existing booking (${fmt(minuteOfDay(b.start))}–${fmt(minuteOfDay(b.end))}, ${b.bookedBy}).`,
      };
    }
  }
  return { available: true, reasonCode: 'AVAILABLE', message: MESSAGES.AVAILABLE };
}

/** Validation first, then availability. */
export function checkRequest(
  req: CheckRequest,
  now: string,
  bookings: readonly ContractBooking[]
): CheckResult {
  const v = validateRequest(req, now);
  if (!v.ok) return v.result;
  return calculateAvailability(v.startMin, v.endMin, req.blocked, bookings);
}
