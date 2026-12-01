import type { DateRangeValue } from '@/components/ui/DateRange';

export interface RangePreset { id: string; label: string; range: DateRangeValue }

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m = 1..12

/** Preset statement periods from the IST date key 'YYYY-MM-DD'. Indian financial year runs 1 April to 31 March. */
export function statementPresets(todayKey: string): RangePreset[] {
  const y = Number(todayKey.slice(0, 4));
  const m = Number(todayKey.slice(5, 7));
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const fyStart = m >= 4 ? y : y - 1;
  return [
    { id: 'month', label: 'This month', range: { from: `${y}-${pad(m)}-01`, to: todayKey } },
    { id: 'last-month', label: 'Last month', range: { from: `${prevY}-${pad(prevM)}-01`, to: `${prevY}-${pad(prevM)}-${pad(lastDay(prevY, prevM))}` } },
    { id: 'fy', label: `FY ${fyStart}-${String(fyStart + 1).slice(2)} so far`, range: { from: `${fyStart}-04-01`, to: todayKey } },
    { id: 'last-fy', label: `FY ${fyStart - 1}-${String(fyStart).slice(2)}`, range: { from: `${fyStart - 1}-04-01`, to: `${fyStart}-03-31` } },
  ];
}
