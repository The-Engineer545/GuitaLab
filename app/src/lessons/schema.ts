import { GUITAR_STRINGS, midiToFrequency } from '../audio/notes';
import { DEFAULT_INSTRUMENT_ID, getInstrument, type Instrument } from '../audio/instruments';

/** Una nota de la lección, tal como se escribe en el archivo JSON. */
export interface LessonNote {
  /** Momento en que suena, en tiempos (pulsos) desde el inicio. */
  beat: number;
  /** Cuerda: 1 = Mi agudo (la más fina) … 6 = Mi grave (la más gruesa). */
  string: number;
  /** Traste: 0 = cuerda al aire. */
  fret: number;
  /** Duración en tiempos (1 por defecto). */
  duration?: number;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  /** Nivel de la ruta (1, 2, 3…). */
  level: number;
  /** Orden dentro del nivel. */
  order: number;
  /** Velocidad original en pulsos por minuto. */
  bpm: number;
  /** Tiempos por compás (para la cuenta inicial). 4 por defecto. */
  beatsPerBar?: number;
  /** De dónde viene: ejercicio original o melodía de dominio público. */
  credit: string;
  notes: LessonNote[];
}

/** Nota lista para el reproductor, con tiempos en segundos. */
export interface TimedNote {
  index: number;
  time: number;
  duration: number;
  string: number;
  fret: number;
  midi: number;
  frequency: number;
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Revisa una lección y devuelve la lista de problemas (vacía si está bien). */
export function validateLesson(data: unknown): string[] {
  const errors: string[] = [];
  if (typeof data !== 'object' || data === null) return ['La lección no es un objeto'];
  const l = data as Record<string, unknown>;
  if (typeof l.id !== 'string' || !/^[a-z0-9-]+$/.test(l.id)) errors.push('id debe usar minúsculas, números y guiones');
  if (typeof l.title !== 'string' || !l.title.trim()) errors.push('falta title');
  if (typeof l.description !== 'string') errors.push('falta description');
  if (typeof l.credit !== 'string' || !l.credit.trim()) errors.push('falta credit');
  if (!isInt(l.level) || l.level < 1) errors.push('level debe ser un entero ≥ 1');
  if (!isInt(l.order) || l.order < 1) errors.push('order debe ser un entero ≥ 1');
  if (!isNum(l.bpm) || l.bpm < 30 || l.bpm > 200) errors.push('bpm debe estar entre 30 y 200');
  if (l.beatsPerBar !== undefined && (!isInt(l.beatsPerBar) || l.beatsPerBar < 2 || l.beatsPerBar > 7))
    errors.push('beatsPerBar debe estar entre 2 y 7');
  if (!Array.isArray(l.notes) || l.notes.length === 0) {
    errors.push('notes debe tener al menos una nota');
    return errors;
  }
  let lastBeat = -Infinity;
  l.notes.forEach((n: unknown, i: number) => {
    const where = `nota ${i + 1}`;
    if (typeof n !== 'object' || n === null) {
      errors.push(`${where}: no es un objeto`);
      return;
    }
    const note = n as Record<string, unknown>;
    if (!isNum(note.beat) || note.beat < 0) errors.push(`${where}: beat debe ser ≥ 0`);
    else if (note.beat < lastBeat) errors.push(`${where}: las notas deben ir en orden`);
    else lastBeat = note.beat;
    if (!isInt(note.string) || note.string < 1 || note.string > 6) errors.push(`${where}: string debe ser de 1 a 6`);
    if (!isInt(note.fret) || note.fret < 0 || note.fret > 12) errors.push(`${where}: fret debe ser de 0 a 12`);
    if (note.duration !== undefined && (!isNum(note.duration) || note.duration <= 0))
      errors.push(`${where}: duration debe ser mayor que 0`);
  });
  return errors;
}

/** Traste más alto que se usa al recolocar notas en otro instrumento (casi todos tienen 19 o más). */
const MAX_FRET = 15;

/**
 * Elige dónde tocar una nota (midi) en el instrumento: en la misma cuerda si existe
 * y afina igual; si no, en la cuerda que necesite el traste más bajo.
 * Si la nota no cabe en el mástil, se sube o baja de octava hasta que quepa.
 */
export function placeNote(midi: number, inst: Instrument, preferredString?: number): { string: number; fret: number; midi: number } {
  const lowest = Math.min(...inst.strings.map((s) => s.midi));
  const highest = Math.max(...inst.strings.map((s) => s.midi)) + MAX_FRET;
  let m = midi;
  while (m < lowest) m += 12;
  while (m > highest) m -= 12;

  const same = inst.strings.find((s) => s.number === preferredString);
  if (same && m - same.midi >= 0 && m - same.midi <= MAX_FRET) return { string: same.number, fret: m - same.midi, midi: m };

  let best = inst.strings[0];
  for (const s of inst.strings) {
    const fret = m - s.midi;
    const bestFret = m - best.midi;
    if (fret >= 0 && (bestFret < 0 || fret < bestFret)) best = s;
  }
  return { string: best.number, fret: m - best.midi, midi: m };
}

/**
 * Convierte las notas a segundos según la velocidad elegida (1 = original) y las
 * coloca en las cuerdas del instrumento (las lecciones se escriben para guitarra de 6).
 */
export function buildTimeline(lesson: Lesson, speed: number, inst: Instrument = getInstrument(DEFAULT_INSTRUMENT_ID)): TimedNote[] {
  const beatSeconds = 60 / (lesson.bpm * speed);
  return lesson.notes.map((n, index) => {
    const open = GUITAR_STRINGS.find((s) => s.number === n.string)!;
    // Se mantiene la misma cuerda solo si en este instrumento afina igual (en el bajo, la 3ª es otra nota).
    const sameTuning = inst.strings[n.string - 1]?.midi === open.midi + inst.octaveShift;
    const placed = placeNote(open.midi + n.fret + inst.octaveShift, inst, sameTuning ? n.string : undefined);
    return {
      index,
      time: n.beat * beatSeconds,
      duration: (n.duration ?? 1) * beatSeconds,
      string: placed.string,
      fret: placed.fret,
      midi: placed.midi,
      frequency: midiToFrequency(placed.midi),
    };
  });
}
