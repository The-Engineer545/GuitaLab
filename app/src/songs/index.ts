import { validateLesson, type Lesson } from '../lessons/schema';

/**
 * Canciones para tocar: mismo formato que las lecciones, pero todas abiertas desde el principio.
 * En una canción, «level» es la dificultad (1 fácil, 2 media, 3 difícil).
 * Para añadir una basta con poner otro .json en data/ (solo melodías de dominio público).
 */
export const DIFFICULTY_NAMES: Record<number, string> = {
  1: 'Fácil',
  2: 'Media',
  3: 'Difícil',
};

const modules = import.meta.glob('./data/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export const SONGS: Lesson[] = Object.entries(modules)
  .filter(([path, data]) => {
    const errors = validateLesson(data);
    if (errors.length) console.error(`Canción ignorada (${path}): ${errors.join('; ')}`);
    return errors.length === 0;
  })
  .map(([, data]) => data as Lesson)
  .sort((a, b) => a.level - b.level || a.order - b.order);

export function findSong(id: string): Lesson | undefined {
  return SONGS.find((s) => s.id === id);
}

/** Clave con la que se guarda el progreso de una canción (separada de las lecciones). */
export function songProgressId(id: string): string {
  return `cancion:${id}`;
}
