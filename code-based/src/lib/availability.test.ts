import { describe, it, expect } from 'vitest';
import { checkAvailability } from './availability';
import { fromTimeInput, toTimeInput } from './format';
import { SAMPLE_BOOKINGS, SAMPLE_ROOMS } from '../data';
import type { Booking, Room } from '../types';

const room: Room = { id: 'R001', name: 'Lecture Hall A', building: 'North Wing', capacity: 120, blocked: false };
const blockedRoom: Room = { ...room, id: 'R003', blocked: true };
const NOW = 510; // 08:30

describe('checkAvailability: AC1 start/end rules', () => {
  it('rejects start equal to end', () => {
    expect(checkAvailability(room, 600, 600, NOW, []).available).toBe(false);
  });

  it('rejects start later than end', () => {
    expect(checkAvailability(room, 660, 600, NOW, []).available).toBe(false);
  });

  it('rejects a start time in the past', () => {
    const result = checkAvailability(room, 480, 540, NOW, []);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('Start time must be after the current time.');
  });

  it('rejects a start equal to the current time', () => {
    const result = checkAvailability(room, NOW, 570, NOW, []);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('Start time must be after the current time.');
  });

  it('accepts a start one minute after the current time', () => {
    expect(checkAvailability(room, NOW + 1, NOW + 61, NOW, []).available).toBe(true);
  });

  it('rejects a negative start time', () => {
    const result = checkAvailability(room, -10, 60, -20, []);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('Time must be within 00:00–24:00 (0–1440 minutes).');
  });

  it('rejects an end time after 1440 minutes', () => {
    const result = checkAvailability(room, 1380, 1441, NOW, []);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('Time must be within 00:00–24:00 (0–1440 minutes).');
  });

  it('accepts a booking ending exactly at 1440 minutes', () => {
    expect(checkAvailability(room, 1380, 1440, NOW, []).available).toBe(true);
  });
});

describe('checkAvailability: AC2 maximum duration', () => {
  it('accepts a booking of exactly 120 minutes', () => {
    expect(checkAvailability(room, 600, 720, NOW, []).available).toBe(true);
  });

  it('rejects a booking of 121 minutes', () => {
    const result = checkAvailability(room, 600, 721, NOW, []);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('Bookings cannot exceed 120 minutes.');
  });
});

describe('checkAvailability: AC3 blocked room', () => {
  it('rejects a request for a blocked room', () => {
    const fixtureBlocked = SAMPLE_ROOMS.find((r) => r.blocked);
    const result = checkAvailability(fixtureBlocked, 600, 660, NOW, []);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('This room is currently blocked for maintenance.');
  });

  it('rejects a blocked room even with no bookings', () => {
    expect(checkAvailability(blockedRoom, 600, 660, NOW, []).available).toBe(false);
  });
});

describe('checkAvailability: AC4 overlaps', () => {
  const existing: Booking[] = [{ roomId: 'R001', start: 540, end: 630, bookedBy: 'Dr. Tanaka' }];

  it('rejects a request that overlaps the start of an existing booking', () => {
    const result = checkAvailability(room, 600, 660, NOW, existing);
    expect(result.available).toBe(false);
    expect(result.reason).toContain('Overlaps an existing booking');
    expect(result.reason).toContain('Dr. Tanaka');
  });

  it('rejects a request fully inside an existing booking', () => {
    expect(checkAvailability(room, 550, 600, NOW, existing).available).toBe(false);
  });

  it('rejects a request that fully contains an existing booking', () => {
    expect(checkAvailability(room, 530, 640, NOW, existing).available).toBe(false);
  });

  it('allows a request that starts exactly when an existing booking ends', () => {
    expect(checkAvailability(room, 630, 690, NOW, existing).available).toBe(true);
  });

  it('allows a request that ends exactly when an existing booking starts', () => {
    const later: Booking[] = [{ roomId: 'R001', start: 600, end: 660, bookedBy: 'Prof. Lin' }];
    expect(checkAvailability(room, 540, 600, NOW, later).available).toBe(true);
  });

  it('ignores bookings for other rooms', () => {
    const otherRoom: Booking[] = [{ roomId: 'R002', start: 600, end: 660, bookedBy: 'Ms. Okafor' }];
    expect(checkAvailability(room, 600, 660, NOW, otherRoom).available).toBe(true);
  });
});

describe('checkAvailability: AC5 read-only and available result', () => {
  it('returns an available result for a free slot', () => {
    const result = checkAvailability(room, 600, 660, NOW, []);
    expect(result).toEqual({
      available: true,
      reason: 'Room is available for the selected interval.',
    });
  });

  it('does not change the fixture bookings', () => {
    const before = structuredClone(SAMPLE_BOOKINGS);
    checkAvailability(SAMPLE_ROOMS[0], 600, 660, NOW, SAMPLE_BOOKINGS);
    checkAvailability(SAMPLE_ROOMS[0], 540, 600, NOW, SAMPLE_BOOKINGS);
    expect(SAMPLE_BOOKINGS).toEqual(before);
  });

  it('rejects a missing room', () => {
    expect(checkAvailability(undefined, 600, 660, NOW, []).available).toBe(false);
  });
});

describe('time input helpers', () => {
  it('formats minutes as HH:MM', () => {
    expect(toTimeInput(0)).toBe('00:00');
    expect(toTimeInput(600)).toBe('10:00');
    expect(toTimeInput(1439)).toBe('23:59');
  });

  it('parses HH:MM into minutes', () => {
    expect(fromTimeInput('00:00')).toBe(0);
    expect(fromTimeInput('10:30')).toBe(630);
    expect(fromTimeInput('23:59')).toBe(1439);
  });

  it('round-trips minutes through the input format', () => {
    for (const min of [0, 510, 630, 1380]) {
      expect(fromTimeInput(toTimeInput(min))).toBe(min);
    }
  });

  it('returns NaN for an empty input', () => {
    expect(Number.isNaN(fromTimeInput(''))).toBe(true);
  });

  it('rejects a non-numeric start or end time', () => {
    const result = checkAvailability(room, NaN, 660, NOW, []);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('Please enter a valid start and end time.');
    expect(checkAvailability(room, 600, NaN, NOW, []).available).toBe(false);
  });

  it('rejects a cleared time field', () => {
    const result = checkAvailability(room, fromTimeInput(''), 660, NOW, []);
    expect(result.reason).toBe('Please enter a valid start and end time.');
  });
});
