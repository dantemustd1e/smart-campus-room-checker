import { useState, useMemo, useEffect, useRef } from 'react';
import { CheckCircle2, XCircle, Clock, MapPin, Users, Ban, Sparkles } from 'lucide-react';
import { SAMPLE_ROOMS, SAMPLE_BOOKINGS, REFERENCE_DATE, contractBookingsFor } from './data';
import {
  checkRequest,
  minuteOfDay,
  toLocalDateTime,
  MAX_DURATION_MINUTES,
} from './lib/contract';
import type { ContractReasonCode } from './lib/contract';
import { fmt } from './lib/format';
import { explainAvailability, makeExplainSnapshot, isSnapshotCurrent } from './lib/explain';
import type { MockMode, ExplainRequestSnapshot, ReasonCode } from './lib/explain';
import { Timeline } from './components/Timeline';
import type { Room } from './types';

// Contract reason codes -> reason codes of the optional P11 explain feature.
const EXPLAIN_CODE: Record<ContractReasonCode, ReasonCode> = {
  AVAILABLE: 'AVAILABLE',
  OVERLAP: 'OVERLAP',
  ROOM_BLOCKED: 'BLOCKED',
  START_IN_PAST: 'PAST_TIME',
  DURATION_TOO_LONG: 'TOO_LONG',
  INVALID_START: 'INVALID_TIME',
  INVALID_DURATION: 'INVALID_TIME',
};

function App() {
  const [roomId, setRoomId] = useState<string>('');
  const [startAt, setStartAt] = useState<string>(`${REFERENCE_DATE}T14:00`);
  const [durationText, setDurationText] = useState<string>('60');
  const [blocked, setBlocked] = useState<boolean>(false);
  const [now, setNow] = useState<string>(() => toLocalDateTime(new Date()));
  const [mockMode, setMockMode] = useState<MockMode>('normal');
  const [explanation, setExplanation] = useState<{ text: string; ok: boolean } | null>(null);
  const [explaining, setExplaining] = useState(false);
  const snapshotRef = useRef<ExplainRequestSnapshot | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(toLocalDateTime(new Date())), 30_000);
    return () => clearInterval(id);
  }, []);

  const duration = durationText.trim() === '' ? Number.NaN : Number(durationText);
  const startMin = minuteOfDay(startAt); // minutes from 00:00 of the chosen day
  const endMin = Number.isFinite(duration) ? startMin + duration : startMin;
  const onReferenceDate = startAt.startsWith(REFERENCE_DATE);

  const snapshot = makeExplainSnapshot(`${roomId}|${startAt}|${blocked}`, startMin, endMin, mockMode);
  // Always holds the inputs of the latest render (used after await).
  const latestSnapshotRef = useRef<ExplainRequestSnapshot>(snapshot);
  latestSnapshotRef.current = snapshot;

  // Clear any shown explanation as soon as the inputs behind it change.
  useEffect(() => {
    setExplanation(null);
  }, [snapshot.roomId, snapshot.startMinutes, snapshot.endMinutes, snapshot.mockMode]);

  const selectedRoom: Room | undefined = SAMPLE_ROOMS.find((r) => r.id === roomId);

  const result = useMemo(
    () =>
      checkRequest({ start: startAt, durationMinutes: duration, blocked }, now, contractBookingsFor(roomId)),
    [startAt, duration, blocked, now, roomId]
  );

  const roomBookings = useMemo(
    () => SAMPLE_BOOKINGS.filter((b) => b.roomId === roomId).sort((a, z) => a.start - z.start),
    [roomId]
  );

  const durationValid = Number.isInteger(duration) && duration > 0 && duration <= MAX_DURATION_MINUTES;

  async function handleExplain() {
    if (!selectedRoom || explaining) return;
    setExplaining(true);
    const requestSnapshot = snapshot;
    snapshotRef.current = requestSnapshot;
    const response = await explainAvailability(
      {
        roomLabel: selectedRoom.name,
        startMinutes: startMin,
        endMinutes: endMin,
        isAvailable: result.available,
        reasonCode: EXPLAIN_CODE[result.reasonCode],
      },
      mockMode
    );
    setExplaining(false);
    // Drop a response that arrived after the inputs changed.
    if (
      snapshotRef.current === requestSnapshot &&
      isSnapshotCurrent(requestSnapshot, latestSnapshotRef.current)
    ) {
      setExplanation({ text: response.explanation, ok: response.ok });
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-tight">
              Smart Campus Room Availability
            </h1>
            <p className="text-sm text-slate-500">
              Check if a room is free for your time slot. Current time: {now.replace('T', ' ')}
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Form card */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Check a room</h2>

          {/* Room selector */}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Room</span>
            <select
              value={roomId}
              onChange={(e) => {
                setRoomId(e.target.value);
                setBlocked(SAMPLE_ROOMS.find((r) => r.id === e.target.value)?.blocked ?? false);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="">Select a room…</option>
              {SAMPLE_ROOMS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.building} (cap {r.capacity}){r.blocked ? ' [Blocked]' : ''}
                </option>
              ))}
            </select>
          </label>

          {/* Start and duration inputs */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block min-w-0">
              <span className="text-sm font-medium text-slate-700 flex items-center gap-1">
                <Clock className="w-4 h-4 text-slate-400" /> Start date and time
              </span>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </label>
            <label className="block min-w-0">
              <span className="text-sm font-medium text-slate-700 flex items-center gap-1">
                <Clock className="w-4 h-4 text-slate-400" /> Duration (minutes)
              </span>
              <input
                type="number"
                inputMode="numeric"
                step={1}
                value={durationText}
                onChange={(e) => setDurationText(e.target.value)}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </label>
          </div>

          {/* Duration hint */}
          <p className={`mt-2 text-xs ${durationValid ? 'text-slate-500' : 'text-amber-600'}`}>
            {durationValid && Number.isFinite(startMin)
              ? `Interval: ${fmt(startMin)}–${fmt(endMin % 1440)} (${duration} min)`
              : `Duration must be 1–${MAX_DURATION_MINUTES} minutes.`}
          </p>

          {/* Room status */}
          <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={blocked}
              onChange={(e) => setBlocked(e.target.checked)}
              className="w-4 h-4 accent-rose-600"
            />
            Room is blocked (maintenance)
          </label>
          <p className="mt-1 text-xs text-slate-500">
            Sample bookings are on {REFERENCE_DATE}. Checking never changes them.
          </p>
        </section>

        {/* Availability result */}
        {roomId && (
          <>
            <section
              className={`rounded-xl border p-5 sm:p-6 transition-colors ${
                result.available
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-rose-50 border-rose-200'
              }`}
            >
              <div className="flex items-start gap-3">
                {result.available ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p
                    className={`font-semibold ${result.available ? 'text-emerald-800' : 'text-rose-800'}`}
                  >
                    {result.available ? 'Available' : 'Unavailable'}
                  </p>
                  <p className={`text-sm mt-0.5 ${result.available ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {result.message}
                  </p>
                </div>
              </div>
            </section>

            {/* Mock AI explanation (deterministic checker above stays authoritative) */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-end gap-3">
                <button
                  type="button"
                  onClick={handleExplain}
                  disabled={explaining}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-800 text-white text-sm font-medium px-4 py-2 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  {explaining ? 'Explaining…' : 'Explain availability'}
                </button>
                <label className="block">
                  <span className="sr-only">Mock mode</span>
                  <select
                    value={mockMode}
                    onChange={(e) => setMockMode(e.target.value as MockMode)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="normal">Mock mode: normal</option>
                    <option value="timeout">Mock mode: timeout</option>
                    <option value="error">Mock mode: error</option>
                  </select>
                </label>
              </div>

              {explanation && (
                <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
                    AI-generated explanation (not the booking status) · Mock AI (no real model)
                  </p>
                  <p className={`text-sm ${explanation.ok ? 'text-slate-700' : 'text-amber-700'}`}>
                    {explanation.text}
                  </p>
                </div>
              )}
            </section>
          </>
        )}

        {/* Room detail + timeline */}
        {selectedRoom && (
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <h3 className="font-semibold text-slate-900">{selectedRoom.name}</h3>
                <p className="text-sm text-slate-500">{selectedRoom.building}</p>
              </div>
              <div className="flex items-center gap-3 text-sm text-slate-600">
                <span className="flex items-center gap-1">
                  <Users className="w-4 h-4 text-slate-400" /> {selectedRoom.capacity}
                </span>
                {blocked && (
                  <span className="flex items-center gap-1 text-rose-600 font-medium">
                    <Ban className="w-4 h-4" /> Blocked
                  </span>
                )}
              </div>
            </div>

            {/* Visual timeline */}
            <div className="mt-4">
              <Timeline
                start={startMin}
                end={endMin}
                bookings={onReferenceDate ? roomBookings : []}
                blocked={blocked}
              />
            </div>

            {/* Existing bookings list */}
            {roomBookings.length > 0 ? (
              <div className="mt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                  Existing bookings ({REFERENCE_DATE})
                </h4>
                <ul className="space-y-1.5">
                  {roomBookings.map((b, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between text-sm bg-slate-50 rounded-lg px-3 py-2"
                    >
                      <span className="font-medium text-slate-700">
                        {fmt(b.start)} – {fmt(b.end)}
                      </span>
                      <span className="text-slate-500">{b.bookedBy}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-400">No existing bookings for this room.</p>
            )}
          </section>
        )}
      </main>

      <footer className="max-w-3xl mx-auto px-4 sm:px-6 pb-8">
        <p className="text-xs text-slate-400 text-center">
          Fictional sample data only — no real bookings are modified.
        </p>
      </footer>
    </div>
  );
}

export default App;
