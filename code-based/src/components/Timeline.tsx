import { fmt } from '../lib/format';

const TIMELINE_START = 7 * 60; // 07:00
const TIMELINE_END = 21 * 60;  // 21:00
const TIMELINE_SPAN = TIMELINE_END - TIMELINE_START;

export function Timeline({
  start,
  end,
  bookings,
  blocked,
}: {
  start: number;
  end: number;
  bookings: { start: number; end: number; bookedBy: string }[];
  blocked: boolean;
}) {
  const pct = (min: number) =>
    Math.max(0, Math.min(100, ((min - TIMELINE_START) / TIMELINE_SPAN) * 100));

  const ticks: { label: string; left: number }[] = [];
  for (let h = 7; h <= 21; h += 2) {
    ticks.push({ label: `${String(h).padStart(2, '0')}:00`, left: pct(h * 60) });
  }

  return (
    <div>
      <div className="relative h-16 bg-slate-100 rounded-lg overflow-hidden">
        {/* hour grid lines */}
        {ticks.map((t, i) => (
          <div
            key={i}
            className="absolute top-0 bottom-0 border-l border-slate-200"
            style={{ left: `${t.left}%` }}
          />
        ))}

        {/* existing bookings */}
        {bookings.map((b, i) => (
          <div
            key={i}
            className="absolute top-1 bottom-1 bg-slate-300 rounded flex items-center justify-center overflow-hidden"
            style={{ left: `${pct(b.start)}%`, width: `${pct(b.end) - pct(b.start)}%` }}
            title={`${fmt(b.start)}–${fmt(b.end)} ${b.bookedBy}`}
          >
            <span className="text-[10px] text-slate-600 font-medium truncate px-1">
              {fmt(b.start)}–{fmt(b.end)}
            </span>
          </div>
        ))}

        {/* candidate interval */}
        <div
          className={`absolute top-0 bottom-0 border-2 rounded flex items-center justify-center ${
            blocked ? 'bg-rose-200 border-rose-400' : 'bg-teal-200 border-teal-500'
          }`}
          style={{ left: `${pct(start)}%`, width: `${Math.max(1.5, pct(end) - pct(start))}%` }}
          title={`Candidate ${fmt(start)}–${fmt(end)}`}
        >
          <span className={`text-[10px] font-semibold truncate px-1 ${blocked ? 'text-rose-700' : 'text-teal-700'}`}>
            {fmt(start)}–{fmt(end)}
          </span>
        </div>
      </div>

      {/* tick labels */}
      <div className="relative h-5 mt-1">
        {ticks.map((t, i) => (
          <span
            key={i}
            className="absolute text-[10px] text-slate-400 -translate-x-1/2"
            style={{ left: `${t.left}%` }}
          >
            {t.label}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-slate-300 inline-block" /> Existing
        </span>
        <span className="flex items-center gap-1">
          <span className={`w-3 h-3 rounded border-2 inline-block ${blocked ? 'bg-rose-200 border-rose-400' : 'bg-teal-200 border-teal-500'}`} />
          Your slot
        </span>
      </div>
    </div>
  );
}
