import chordsData from './chords.json';
import exercisesData from './exercises.json';
import { GUITAR_STRINGS } from '../audio/notes';

/** Un acorde: trastes por cuerda, de la 6ª (Mi grave) a la 1ª (Mi agudo); −1 = no se toca. */
export interface Chord {
  id: string;
  name: string;
  short: string;
  frets: number[];
  /** Dedo de la mano izquierda por cuerda: 1 índice, 2 medio, 3 anular, 4 meñique; 0 = ninguno. */
  fingers: number[];
}

export interface ChordExercise {
  id: string;
  title: string;
  description: string;
  chords: [string, string];
  bpm: number;
  beatsPerChord: number;
  changes: number;
}

export const CHORDS: Chord[] = chordsData as Chord[];
export const CHORD_EXERCISES: ChordExercise[] = exercisesData as ChordExercise[];

/** Midi de las cuerdas al aire, de la 6ª a la 1ª. */
const OPEN_MIDI = [...GUITAR_STRINGS].sort((a, b) => b.number - a.number).map((s) => s.midi);

export function findChord(id: string): Chord | undefined {
  return CHORDS.find((c) => c.id === id);
}

export function findExercise(id: string): ChordExercise | undefined {
  return CHORD_EXERCISES.find((e) => e.id === id);
}

/** Notas (en midi) que suenan con el acorde. */
export function chordMidis(chord: Chord): number[] {
  return chord.frets.flatMap((f, i) => (f >= 0 ? [OPEN_MIDI[i] + f] : []));
}

/** Clases de nota (0 = Do … 11 = Si) del acorde. */
export function pitchClassesOf(chord: Chord): number[] {
  return [...new Set(chordMidis(chord).map((m) => m % 12))].sort((a, b) => a - b);
}

/** Revisa que los datos del acorde tengan sentido. */
export function validateChord(c: Chord): string[] {
  const e: string[] = [];
  if (!/^[a-z0-9-]+$/.test(c.id)) e.push('id inválido');
  if (c.frets.length !== 6) e.push('frets debe tener 6 valores');
  if (c.fingers.length !== 6) e.push('fingers debe tener 6 valores');
  c.frets.forEach((f, i) => {
    if (!Number.isInteger(f) || f < -1 || f > 12) e.push(`traste inválido en cuerda ${6 - i}`);
    if (f <= 0 && c.fingers[i] !== 0) e.push(`cuerda ${6 - i}: sin traste no lleva dedo`);
    if (f > 0 && !(c.fingers[i] >= 1 && c.fingers[i] <= 4)) e.push(`cuerda ${6 - i}: falta el dedo`);
  });
  return e;
}
