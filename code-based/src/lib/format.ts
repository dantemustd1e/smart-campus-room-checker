export function fmt(min: number): string {
  if (!Number.isFinite(min)) return '--:--';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function toTimeInput(min: number): string {
  if (!Number.isFinite(min)) return '';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function fromTimeInput(val: string): number {
  if (!val) return NaN;
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}
