import { validateLesson, type Lesson } from './schema';

/** Nombres de los niveles. Para añadir lecciones basta con poner otro .json en data/. */
export const LEVEL_NAMES: Record<number, string> = {
  1: 'Cuerdas al aire',
  2: 'Primeras notas pisadas',
  3: 'Primeras melodías',
};

const modules = import.meta.glob('./data/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export const LESSONS: Lesson[] = Object.entries(modules)
  .filter(([path, data]) => {
    const errors = validateLesson(data);
    if (errors.length) console.error(`Lección ignorada (${path}): ${errors.join('; ')}`);
    return errors.length === 0;
  })
  .map(([, data]) => data as Lesson)
  .sort((a, b) => a.level - b.level || a.order - b.order);

export function findLesson(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
