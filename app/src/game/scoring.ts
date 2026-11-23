export type Judgement = 'perfect' | 'good' | 'miss';

/** Margen para «¡Perfecto!» (segundos antes o después). */
export const PERFECT_WINDOW = 0.09;
/** Margen máximo para que la nota cuente. */
export const HIT_WINDOW = 0.22;

export function judgeTiming(dt: number): Judgement {
  const a = Math.abs(dt);
  if (a <= PERFECT_WINDOW) return 'perfect';
  if (a <= HIT_WINDOW) return 'good';
  return 'miss';
}

export interface Summary {
  perfect: number;
  good: number;
  miss: number;
  total: number;
  /** 0..100 */
  percent: number;
  /** 0..3 */
  stars: number;
}

const POINTS: Record<Judgement, number> = { perfect: 1, good: 0.6, miss: 0 };

export function starsFor(percent: number): number {
  if (percent >= 90) return 3;
  if (percent >= 70) return 2;
  if (percent >= 40) return 1;
  return 0;
}

export function summarize(judgements: (Judgement | null)[]): Summary {
  const s = { perfect: 0, good: 0, miss: 0 };
  let points = 0;
  for (const j of judgements) {
    const k = j ?? 'miss';
    s[k]++;
    points += POINTS[k];
  }
  const total = judgements.length;
  const percent = total === 0 ? 0 : Math.round((100 * points) / total);
  return { ...s, total, percent, stars: starsFor(percent) };
}
