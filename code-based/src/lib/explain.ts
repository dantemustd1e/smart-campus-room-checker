import { fmt } from './format';

/** Codes describing why a slot is available or not. Mapped from the
 *  reason texts of checkAvailability — the texts themselves are unchanged. */
export type ReasonCode =
  | 'AVAILABLE'
  | 'OVERLAP'
  | 'BLOCKED'
  | 'PAST_TIME'
  | 'INVALID_TIME'
  | 'TOO_LONG';

export type MockMode = 'normal' | 'timeout' | 'error';

export interface ExplainInput {
  roomLabel: string;
  startMinutes: number;
  endMinutes: number;
  isAvailable: boolean;
  reasonCode: ReasonCode;
  note?: string;
}

export interface ExplainOutput {
  explanation: string;
}

export type ExplainResponse =
  | { ok: true; explanation: string }
  | { ok: false; explanation: string };

export const EXPLAIN_TIMEOUT_MS = 3000;
export const MAX_ROOM_LABEL_LENGTH = 120;
export const MAX_NOTE_LENGTH = 200;
export const MAX_EXPLANATION_LENGTH = 300;
export const MAX_EXPLANATION_SENTENCES = 2;

export const FALLBACK_EXPLANATION =
  'The explanation service is unavailable right now. The availability status above is authoritative.';

const REASON_CODES: ReasonCode[] = [
  'AVAILABLE',
  'OVERLAP',
  'BLOCKED',
  'PAST_TIME',
  'INVALID_TIME',
  'TOO_LONG',
];

const REASON_DETAILS: Record<ReasonCode, string> = {
  AVAILABLE: 'it is free for the whole interval',
  OVERLAP: 'it overlaps an existing booking',
  BLOCKED: 'the room is blocked for maintenance',
  PAST_TIME: 'the start time is in the past',
  INVALID_TIME: 'the selected times are not valid',
  TOO_LONG: 'the booking exceeds the 120 minute limit',
};

export function mapReasonCode(available: boolean, reason: string): ReasonCode {
  if (available) return 'AVAILABLE';
  if (reason.startsWith('Overlaps')) return 'OVERLAP';
  if (reason.startsWith('This room is currently blocked')) return 'BLOCKED';
  if (reason.startsWith('Start time must be after')) return 'PAST_TIME';
  if (reason.startsWith('Bookings cannot exceed')) return 'TOO_LONG';
  return 'INVALID_TIME';
}

/** Rejects empty, malformed or too long input before the adapter is called. */
export function validateExplainInput(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) return 'Input must be an object.';
  const i = input as Partial<ExplainInput>;
  if (typeof i.roomLabel !== 'string' || !i.roomLabel.trim()) return 'Room label is required.';
  if (i.roomLabel.length > MAX_ROOM_LABEL_LENGTH) {
    return `Room label must be at most ${MAX_ROOM_LABEL_LENGTH} characters.`;
  }
  for (const [name, value] of [
    ['Start', i.startMinutes],
    ['End', i.endMinutes],
  ] as const) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1440) {
      return `${name} time is invalid.`;
    }
  }
  if (typeof i.isAvailable !== 'boolean') return 'isAvailable must be a boolean.';
  if (!i.reasonCode || !REASON_CODES.includes(i.reasonCode)) return 'reasonCode is invalid.';
  if (i.note !== undefined) {
    if (typeof i.note !== 'string') return 'Note must be a string.';
    if (i.note.length > MAX_NOTE_LENGTH) {
      return `Note must be at most ${MAX_NOTE_LENGTH} characters.`;
    }
  }
  return null;
}

export function countSentences(text: string): number {
  return text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;
}

/** Pure snapshot of the inputs an explanation was requested for, so a
 *  response that arrives after the inputs changed can be discarded. */
export interface ExplainRequestSnapshot {
  roomId: string;
  startMinutes: number;
  endMinutes: number;
  mockMode: MockMode;
}

export function makeExplainSnapshot(
  roomId: string,
  startMinutes: number,
  endMinutes: number,
  mockMode: MockMode
): ExplainRequestSnapshot {
  return { roomId, startMinutes, endMinutes, mockMode };
}

/** Returns true when the response still matches the current inputs. */
export function isSnapshotCurrent(
  request: ExplainRequestSnapshot,
  current: ExplainRequestSnapshot
): boolean {
  return (
    request.roomId === current.roomId &&
    request.startMinutes === current.startMinutes &&
    request.endMinutes === current.endMinutes &&
    request.mockMode === current.mockMode
  );
}

/** Model output is untrusted: shape, length, sentence count and agreement
 *  with the authoritative checker result are all enforced here. */
export function validateExplanation(output: unknown, isAvailable: boolean): boolean {
  if (typeof output !== 'object' || output === null) return false;
  const explanation = (output as Partial<ExplainOutput>).explanation;
  if (typeof explanation !== 'string') return false;
  const trimmed = explanation.trim();
  if (!trimmed || trimmed.length > MAX_EXPLANATION_LENGTH) return false;
  if (countSentences(trimmed) > MAX_EXPLANATION_SENTENCES) return false;
  const saysUnavailable = /not available|unavailable/i.test(trimmed);
  const saysAvailable = /\bavailable\b/i.test(trimmed) && !saysUnavailable;
  return isAvailable ? saysAvailable : saysUnavailable;
}

function buildExplanation(input: ExplainInput): string {
  const window = `${fmt(input.startMinutes)}–${fmt(input.endMinutes)}`;
  return `${input.roomLabel} is ${input.isAvailable ? '' : 'not '}available from ${window} because ${REASON_DETAILS[input.reasonCode]}.`;
}

/** Mock model. Misbehaves on demand so the fallback path can be tested. */
export async function mockExplain(input: ExplainInput, mode: MockMode): Promise<ExplainOutput> {
  if (mode === 'timeout') return new Promise<ExplainOutput>(() => {});
  await new Promise((resolve) => setTimeout(resolve, mode === 'error' ? 0 : 100));
  if (mode === 'error') throw new Error('Mock AI request failed');
  return { explanation: buildExplanation(input) };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

export async function explainAvailability(
  input: ExplainInput,
  mode: MockMode
): Promise<ExplainResponse> {
  if (validateExplainInput(input) !== null) {
    return { ok: false, explanation: FALLBACK_EXPLANATION };
  }
  try {
    const output = await withTimeout(mockExplain(input, mode), EXPLAIN_TIMEOUT_MS);
    if (!validateExplanation(output, input.isAvailable)) {
      return { ok: false, explanation: FALLBACK_EXPLANATION };
    }
    return { ok: true, explanation: output.explanation.trim() };
  } catch {
    return { ok: false, explanation: FALLBACK_EXPLANATION };
  }
}
