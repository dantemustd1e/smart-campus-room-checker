import { describe, it, expect } from 'vitest';
import { checkRequest, parseLocalDateTime, validateRequest, MESSAGES } from './contract';
import { contractBookingsFor, REFERENCE_DATE } from '../data';

// Fixed "now" so the tests do not depend on the real clock.
const NOW = '2026-11-27T18:00';
// Contract room: Lecture Hall A (R001), bookings 09:00-10:30 and 12:00-13:00 on 2030-06-03.
const BOOKINGS = contractBookingsFor('R001');
const D = REFERENCE_DATE;

describe('P12 contract fixtures', () => {
  it('uses Lecture Hall A with two fixed bookings', () => {
    expect(BOOKINGS).toEqual([
      { start: '2030-06-03T09:00', end: '2030-06-03T10:30', bookedBy: 'Dr. Tanaka' },
      { start: '2030-06-03T12:00', end: '2030-06-03T13:00', bookedBy: 'Prof. Lin' },
    ]);
  });
});

describe('P12 shared tests T1-T8', () => {
  it('T1: valid free interval -> Available', () => {
    const r = checkRequest({ start: `${D}T14:00`, durationMinutes: 60, blocked: false }, NOW, BOOKINGS);
    expect(r).toEqual({ available: true, reasonCode: 'AVAILABLE', message: MESSAGES.AVAILABLE });
  });

  it('T2: overlap with an existing booking -> Unavailable', () => {
    const r = checkRequest({ start: `${D}T09:30`, durationMinutes: 60, blocked: false }, NOW, BOOKINGS);
    expect(r.available).toBe(false);
    expect(r.reasonCode).toBe('OVERLAP');
    expect(r.message).toBe('Overlaps an existing booking (09:00–10:30, Dr. Tanaka).');
  });

  it('T3: blocked room -> Unavailable', () => {
    const r = checkRequest({ start: `${D}T14:00`, durationMinutes: 60, blocked: true }, NOW, BOOKINGS);
    expect(r).toEqual({ available: false, reasonCode: 'ROOM_BLOCKED', message: MESSAGES.ROOM_BLOCKED });
  });

  it('T4: duration = 0 -> validation error', () => {
    const r = checkRequest({ start: `${D}T14:00`, durationMinutes: 0, blocked: false }, NOW, BOOKINGS);
    expect(r).toEqual({ available: false, reasonCode: 'INVALID_DURATION', message: MESSAGES.INVALID_DURATION });
  });

  it('T5: duration = 121 minutes -> validation error', () => {
    const r = checkRequest({ start: `${D}T14:00`, durationMinutes: 121, blocked: false }, NOW, BOOKINGS);
    expect(r).toEqual({
      available: false,
      reasonCode: 'DURATION_TOO_LONG',
      message: 'Duration must be 120 minutes or less. You entered 121 minutes. Please shorten the booking.',
    });
  });

  it('T6: past start time -> validation error', () => {
    const r = checkRequest({ start: '2025-01-15T10:00', durationMinutes: 60, blocked: false }, NOW, BOOKINGS);
    expect(r).toEqual({ available: false, reasonCode: 'START_IN_PAST', message: MESSAGES.START_IN_PAST });
  });

  it('T7: adjacent non-overlapping interval -> Available', () => {
    // 10:30-12:00 starts exactly when Dr. Tanaka ends and ends exactly when Prof. Lin starts.
    const r = checkRequest({ start: `${D}T10:30`, durationMinutes: 90, blocked: false }, NOW, BOOKINGS);
    expect(r.available).toBe(true);
    expect(r.reasonCode).toBe('AVAILABLE');
  });

  it('T8: booking data unchanged after checks', () => {
    const before = structuredClone(BOOKINGS);
    const frozen = Object.freeze(BOOKINGS.map((b) => Object.freeze({ ...b })));
    const inputs = [
      { start: `${D}T14:00`, durationMinutes: 60, blocked: false },
      { start: `${D}T09:30`, durationMinutes: 60, blocked: false },
      { start: `${D}T14:00`, durationMinutes: 60, blocked: true },
      { start: `${D}T14:00`, durationMinutes: 0, blocked: false },
      { start: `${D}T14:00`, durationMinutes: 121, blocked: false },
      { start: '2025-01-15T10:00', durationMinutes: 60, blocked: false },
      { start: `${D}T10:30`, durationMinutes: 90, blocked: false },
    ];
    for (const req of inputs) {
      checkRequest(req, NOW, BOOKINGS);
      checkRequest(req, NOW, frozen); // would throw in strict mode if it tried to write
    }
    expect(BOOKINGS).toEqual(before);
    expect(BOOKINGS).toHaveLength(2);
    expect(contractBookingsFor('R001')).toEqual(before);
  });
});

describe('P12 contract edge cases', () => {
  it('accepts exactly 120 minutes', () => {
    expect(checkRequest({ start: `${D}T14:00`, durationMinutes: 120, blocked: false }, NOW, BOOKINGS).available).toBe(true);
  });

  it('rejects a start equal to now', () => {
    expect(validateRequest({ start: NOW, durationMinutes: 30, blocked: false }, NOW)).toEqual({
      ok: false,
      result: { available: false, reasonCode: 'START_IN_PAST', message: MESSAGES.START_IN_PAST },
    });
  });

  it('rejects empty and malformed start values (AC6)', () => {
    for (const start of ['', 'tomorrow', '2030-02-31T10:00', '2030-06-03T25:00', '2030-06-03 10:00']) {
      expect(checkRequest({ start, durationMinutes: 60, blocked: false }, NOW, BOOKINGS).reasonCode).toBe('INVALID_START');
    }
  });

  it('rejects negative, fractional and NaN durations (AC6)', () => {
    for (const d of [-30, 1.5, Number.NaN]) {
      expect(checkRequest({ start: `${D}T14:00`, durationMinutes: d, blocked: false }, NOW, BOOKINGS).reasonCode).toBe('INVALID_DURATION');
    }
  });

  it('checks validation before the blocked flag', () => {
    expect(checkRequest({ start: '2025-01-15T10:00', durationMinutes: 60, blocked: true }, NOW, BOOKINGS).reasonCode).toBe('START_IN_PAST');
  });

  it('ends one minute into a booking -> overlap', () => {
    expect(checkRequest({ start: `${D}T11:00`, durationMinutes: 61, blocked: false }, NOW, BOOKINGS).reasonCode).toBe('OVERLAP');
  });

  it('same time on another date -> available', () => {
    expect(checkRequest({ start: '2030-06-04T09:30', durationMinutes: 60, blocked: false }, NOW, BOOKINGS).available).toBe(true);
  });

  it('parses local date-time strings', () => {
    expect(parseLocalDateTime('2030-06-03T00:00') + 90).toBe(parseLocalDateTime('2030-06-03T01:30'));
  });
});

describe('Issue #2: duration boundaries 0, 120, 121', () => {
  const run = (durationMinutes: number, blocked = false) =>
    checkRequest({ start: `${D}T14:00`, durationMinutes, blocked }, NOW, BOOKINGS);

  it('0 minutes -> INVALID_DURATION with the existing message', () => {
    const r = run(0);
    expect(r.available).toBe(false);
    expect(r.reasonCode).toBe('INVALID_DURATION');
    expect(r.message).toBe('Duration must be a whole number of minutes greater than 0.');
  });

  it('120 minutes -> accepted (upper limit is included)', () => {
    const r = run(120);
    expect(r.available).toBe(true);
    expect(r.reasonCode).toBe('AVAILABLE');
  });

  it('121 minutes -> DURATION_TOO_LONG with the maximum and the entered value', () => {
    const r = run(121);
    expect(r.available).toBe(false);
    expect(r.reasonCode).toBe('DURATION_TOO_LONG');
    expect(r.message).toBe('Duration must be 120 minutes or less. You entered 121 minutes. Please shorten the booking.');
  });

  it('150 minutes -> the message shows the number that was entered', () => {
    const r = run(150);
    expect(r.available).toBe(false);
    expect(r.reasonCode).toBe('DURATION_TOO_LONG');
    expect(r.message).toBe('Duration must be 120 minutes or less. You entered 150 minutes. Please shorten the booking.');
  });

  it('121 minutes on a blocked room -> still the duration message (validation comes first)', () => {
    expect(run(121, true).reasonCode).toBe('DURATION_TOO_LONG');
  });

  it('boundary checks leave the bookings unchanged', () => {
    const before = structuredClone(BOOKINGS);
    for (const d of [0, 120, 121, 150]) run(d);
    expect(BOOKINGS).toEqual(before);
  });
});
