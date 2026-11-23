import { dataKey, migrateLegacyProgress } from './profiles';
import { recordPracticeDay } from './streak';

/**
 * Progreso guardado en este dispositivo (localStorage), separado por perfil.
 */
export interface LessonBest {
  stars: number;
  percent: number;
  playedAt: string;
}

const SETTINGS_KEY = 'guitalab.settings.v1';

migrateLegacyProgress();

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento lleno o bloqueado: seguimos sin guardar */
  }
}

export function getAllBest(): Record<string, LessonBest> {
  return readJson<Record<string, LessonBest>>(dataKey('progress'), {});
}

export function getBest(lessonId: string): LessonBest | null {
  return getAllBest()[lessonId] ?? null;
}

/** Guarda el resultado si mejora el anterior, marca el día como practicado y devuelve el mejor. */
export function saveResult(lessonId: string, stars: number, percent: number): LessonBest {
  const key = dataKey('progress');
  const all = readJson<Record<string, LessonBest>>(key, {});
  const prev = all[lessonId];
  if (!prev || percent > prev.percent) {
    all[lessonId] = { stars, percent, playedAt: new Date().toISOString() };
    writeJson(key, all);
  }
  recordPracticeDay();
  return all[lessonId];
}

export interface PlayerSettings {
  /** Compensación del retraso del micrófono, en milisegundos. */
  latencyMs: number;
  speed: number;
  metronome: boolean;
}

const DEFAULT_SETTINGS: PlayerSettings = { latencyMs: 40, speed: 0.75, metronome: true };

export function loadSettings(): PlayerSettings {
  return { ...DEFAULT_SETTINGS, ...readJson<Partial<PlayerSettings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(s: PlayerSettings): void {
  writeJson(SETTINGS_KEY, s);
}
