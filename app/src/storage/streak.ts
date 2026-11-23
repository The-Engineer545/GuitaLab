import { dataKey } from './profiles';

const DAY_MS = 86_400_000;

/** Fecha local del dispositivo como AAAA-MM-DD. */
export function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toDayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function shiftDay(key: string, days: number): string {
  const d = new Date((toDayNumber(key) + days) * DAY_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export interface StreakInfo {
  /** Días seguidos practicando, contando hoy (o ayer si hoy aún no practicas). */
  current: number;
  /** La racha más larga. */
  best: number;
  practicedToday: boolean;
}

/**
 * Calcula la racha. Un día cuenta si se terminó al menos un ejercicio.
 * Si hoy todavía no practicaste, la racha de ayer sigue viva hasta medianoche.
 */
export function computeStreak(days: string[], today: string): StreakInfo {
  const set = new Set(days);
  const practicedToday = set.has(today);
  let current = 0;
  let cursor = practicedToday ? today : shiftDay(today, -1);
  while (set.has(cursor)) {
    current++;
    cursor = shiftDay(cursor, -1);
  }
  const nums = [...set].map(toDayNumber).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  nums.forEach((n, i) => {
    run = i > 0 && n === nums[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return { current, best: Math.max(best, current), practicedToday };
}

export function getPracticeDays(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(dataKey('days')) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((d): d is string => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

/** Marca hoy como día practicado. */
export function recordPracticeDay(date = new Date()): void {
  const today = localDateKey(date);
  const days = getPracticeDays();
  if (days.includes(today)) return;
  // Se guardan como mucho los últimos 400 días.
  const next = [...days, today].sort().slice(-400);
  try {
    localStorage.setItem(dataKey('days'), JSON.stringify(next));
  } catch {
    /* sin espacio */
  }
}

export function getStreak(): StreakInfo {
  return computeStreak(getPracticeDays(), localDateKey());
}
