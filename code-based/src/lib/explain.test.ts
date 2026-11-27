import { describe, it, expect } from 'vitest';
import {
  mapReasonCode,
  validateExplainInput,
  validateExplanation,
  mockExplain,
  explainAvailability,
  makeExplainSnapshot,
  isSnapshotCurrent,
  FALLBACK_EXPLANATION,
  EXPLAIN_TIMEOUT_MS,
} from './explain';
import { checkAvailability } from './availability';
import { SAMPLE_ROOMS, SAMPLE_BOOKINGS } from '../data';
import type { AvailabilityResult, Room, Booking } from '../types';

describe('mapReasonCode', () => {
  const cases: [boolean, string, string][] = [
    [true, 'Room is available for the selected interval.', 'AVAILABLE'],
    [false, 'Overlaps an existing booking (09:00–10:30, Dr. Tanaka).', 'OVERLAP'],
    [false, 'This room is currently blocked for maintenance.', 'BLOCKED'],
    [false, 'Start time must be after the current time.', 'PAST_TIME'],
    [false, 'Bookings cannot exceed 120 minutes.', 'TOO_LONG'],
    [false, 'Please enter a valid start and end time.', 'INVALID_TIME'],
    [false, 'Please select a room.', 'INVALID_TIME'],
  ];
  for (const [available, reason, code] of cases) {
    it(`maps "${reason}" to ${code}`, () => {
      const result: AvailabilityResult = { available, reason };
      expect(mapReasonCode(result.available, result.reason)).toBe(code);
    });
  }
});

// Regression guard: runs the real checker against the sample data so that a
// reworded reason string in availability.ts breaks these tests instead of
// silently degrading mapReasonCode to INVALID_TIME.
describe('mapReasonCode against real checkAvailability results', () => {
  const current = 510; // 08:30, before every sample start
  const room = (id: string): Room => {
    const r = SAMPLE_ROOMS.find((room) => room.id === id);
    if (!r) throw new Error(`missing sample room ${id}`);
    return r;
  };
  const bookings: Booking[] = SAMPLE_BOOKINGS;

  it('maps an available result to AVAILABLE', () => {
    const result = checkAvailability(room('R002'), 660, 720, current, bookings); // 11:00–12:00, free
    expect(result.available).toBe(true);
    expect(mapReasonCode(result.available, result.reason)).toBe('AVAILABLE');
  });

  it('maps an overlap result to OVERLAP', () => {
    const result = checkAvailability(room('R001'), 600, 660, current, bookings); // 10:00–11:00 over 09:00–10:30
    expect(result.available).toBe(false);
    expect(mapReasonCode(result.available, result.reason)).toBe('OVERLAP');
  });

  it('maps a blocked room result to BLOCKED', () => {
    const result = checkAvailability(room('R003'), 660, 720, current, bookings); // Computer Lab C
    expect(result.available).toBe(false);
    expect(mapReasonCode(result.available, result.reason)).toBe('BLOCKED');
  });

  it('maps a past start time result to PAST_TIME', () => {
    const result = checkAvailability(room('R002'), 510, 570, current, bookings); // start 08:30
    expect(result.available).toBe(false);
    expect(mapReasonCode(result.available, result.reason)).toBe('PAST_TIME');
  });

  it('maps an invalid time result to INVALID_TIME', () => {
    const result = checkAvailability(room('R002'), 660, 660, current, bookings); // start === end
    expect(result.available).toBe(false);
    expect(mapReasonCode(result.available, result.reason)).toBe('INVALID_TIME');
  });

  it('maps a too long result to TOO_LONG', () => {
    const result = checkAvailability(room('R002'), 660, 840, current, bookings); // 180 minutes
    expect(result.available).toBe(false);
    expect(mapReasonCode(result.available, result.reason)).toBe('TOO_LONG');
  });
});

describe('explain request snapshots', () => {
  it('treats an identical snapshot as current', () => {
    const a = makeExplainSnapshot('R001', 600, 660, 'normal');
    const b = makeExplainSnapshot('R001', 600, 660, 'normal');
    expect(isSnapshotCurrent(a, b)).toBe(true);
  });

  it('is not current when the room changed', () => {
    expect(
      isSnapshotCurrent(makeExplainSnapshot('R001', 600, 660, 'normal'), makeExplainSnapshot('R002', 600, 660, 'normal'))
    ).toBe(false);
  });

  it('is not current when a time changed', () => {
    expect(
      isSnapshotCurrent(makeExplainSnapshot('R001', 600, 660, 'normal'), makeExplainSnapshot('R001', 600, 720, 'normal'))
    ).toBe(false);
    expect(
      isSnapshotCurrent(makeExplainSnapshot('R001', 600, 660, 'normal'), makeExplainSnapshot('R001', 540, 660, 'normal'))
    ).toBe(false);
  });

  it('is not current when the mock mode changed', () => {
    expect(
      isSnapshotCurrent(makeExplainSnapshot('R001', 600, 660, 'normal'), makeExplainSnapshot('R001', 600, 660, 'error'))
    ).toBe(false);
  });
});

describe('validateExplainInput', () => {
  const valid = {
    roomLabel: 'Lecture Hall A',
    startMinutes: 600,
    endMinutes: 660,
    isAvailable: false,
    reasonCode: 'OVERLAP' as const,
  };

  it('accepts a valid input', () => {
    expect(validateExplainInput(valid)).toBeNull();
  });

  it('accepts an optional short note', () => {
    expect(validateExplainInput({ ...valid, note: 'Needs a projector' })).toBeNull();
  });

  it('rejects a non-object input', () => {
    expect(validateExplainInput(null)).not.toBeNull();
    expect(validateExplainInput('available')).not.toBeNull();
  });

  it('rejects an empty room label', () => {
    expect(validateExplainInput({ ...valid, roomLabel: '  ' })).not.toBeNull();
  });

  it('rejects a too long room label', () => {
    expect(validateExplainInput({ ...valid, roomLabel: 'x'.repeat(121) })).not.toBeNull();
  });

  it('rejects NaN and out-of-range times', () => {
    expect(validateExplainInput({ ...valid, startMinutes: NaN })).not.toBeNull();
    expect(validateExplainInput({ ...valid, endMinutes: 1500 })).not.toBeNull();
    expect(validateExplainInput({ ...valid, startMinutes: -1 })).not.toBeNull();
  });

  it('rejects a non-boolean isAvailable', () => {
    expect(validateExplainInput({ ...valid, isAvailable: 'yes' })).not.toBeNull();
  });

  it('rejects an unknown reason code', () => {
    expect(validateExplainInput({ ...valid, reasonCode: 'HACKED' })).not.toBeNull();
  });

  it('rejects a note longer than 200 characters', () => {
    expect(validateExplainInput({ ...valid, note: 'x'.repeat(201) })).not.toBeNull();
  });

  it('rejects a non-string note', () => {
    expect(validateExplainInput({ ...valid, note: 42 })).not.toBeNull();
  });
});

describe('validateExplanation', () => {
  it('accepts an explanation that agrees and is well-formed', () => {
    expect(validateExplanation({ explanation: 'The room is available.' }, true)).toBe(true);
    expect(validateExplanation({ explanation: 'The room is not available.' }, false)).toBe(true);
  });

  it('rejects a disagreement with the authoritative result', () => {
    expect(validateExplanation({ explanation: 'The room is available.' }, false)).toBe(false);
    expect(validateExplanation({ explanation: 'The room is not available.' }, true)).toBe(false);
  });

  it('rejects empty or malformed output', () => {
    expect(validateExplanation(null, true)).toBe(false);
    expect(validateExplanation('available', true)).toBe(false);
    expect(validateExplanation({}, true)).toBe(false);
    expect(validateExplanation({ explanation: 42 }, true)).toBe(false);
    expect(validateExplanation({ explanation: '   ' }, true)).toBe(false);
  });

  it('rejects explanations longer than 300 characters', () => {
    const long = 'Available. ' + 'x'.repeat(300);
    expect(validateExplanation({ explanation: long }, true)).toBe(false);
  });

  it('rejects explanations with more than two sentences', () => {
    expect(validateExplanation({ explanation: 'One. Two. Three.' }, true)).toBe(false);
  });
});

describe('mockExplain', () => {
  const input = {
    roomLabel: 'Lecture Hall A',
    startMinutes: 600,
    endMinutes: 660,
    isAvailable: false,
    reasonCode: 'OVERLAP' as const,
  };

  it('returns a well-formed explanation in normal mode', async () => {
    const output = await mockExplain(input, 'normal');
    expect(typeof output.explanation).toBe('string');
    expect(output.explanation).toContain('not available');
  });

  it('throws in error mode', async () => {
    await expect(mockExplain(input, 'error')).rejects.toThrow('Mock AI request failed');
  });

  it('never settles in timeout mode', async () => {
    let settled = false;
    mockExplain(input, 'timeout').then(
      () => (settled = true),
      () => (settled = true)
    );
    await new Promise((resolve) => setTimeout(resolve, EXPLAIN_TIMEOUT_MS + 200));
    expect(settled).toBe(false);
  });
});

describe('explainAvailability', () => {
  const input = {
    roomLabel: 'Lecture Hall A',
    startMinutes: 600,
    endMinutes: 660,
    isAvailable: false,
    reasonCode: 'OVERLAP' as const,
  };

  it('returns the mock explanation in normal mode', async () => {
    const response = await explainAvailability(input, 'normal');
    expect(response.ok).toBe(true);
    expect(response.explanation).toContain('not available');
  });

  it('returns the fallback on error mode', async () => {
    const response = await explainAvailability(input, 'error');
    expect(response.ok).toBe(false);
    expect(response.explanation).toBe(FALLBACK_EXPLANATION);
  });

  it('returns the fallback on timeout mode', async () => {
    const response = await explainAvailability(input, 'timeout');
    expect(response.ok).toBe(false);
    expect(response.explanation).toBe(FALLBACK_EXPLANATION);
  }, 10000);

  it('returns the fallback for invalid input without calling the adapter', async () => {
    const response = await explainAvailability(
      { ...input, note: 'x'.repeat(201) },
      'normal'
    );
    expect(response.ok).toBe(false);
    expect(response.explanation).toBe(FALLBACK_EXPLANATION);
  });
});
