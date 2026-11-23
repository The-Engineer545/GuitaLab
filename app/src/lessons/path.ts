import type { Lesson } from './schema';

export type StepState = 'done' | 'current' | 'locked';

export interface PathStep {
  lesson: Lesson;
  state: StepState;
  stars: number;
  percent: number | null;
  /** Lección que hay que aprobar para abrir esta (si está bloqueada). */
  requires: Lesson | null;
}

/**
 * Ruta de aprendizaje: la primera lección está abierta; cada una se abre
 * al ganar al menos 1 estrella en la anterior.
 */
export function buildPath(
  lessons: Lesson[],
  bestOf: (id: string) => { stars: number; percent: number } | null,
): PathStep[] {
  let previousPassed = true;
  let previous: Lesson | null = null;
  return lessons.map((lesson) => {
    const best = bestOf(lesson.id);
    const stars = best?.stars ?? 0;
    const unlocked = previousPassed;
    const state: StepState = !unlocked ? 'locked' : stars >= 1 ? 'done' : 'current';
    const step: PathStep = {
      lesson,
      state,
      stars,
      percent: best?.percent ?? null,
      requires: unlocked ? null : previous,
    };
    previousPassed = unlocked && stars >= 1;
    previous = lesson;
    return step;
  });
}

export function totalStars(steps: PathStep[]): number {
  return steps.reduce((sum, s) => sum + s.stars, 0);
}
