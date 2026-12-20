export const NOTE_NAMES_ES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
export const NOTE_NAMES_EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export function frequencyToMidi(frequency: number): number {
  return 69 + 12 * Math.log2(frequency / 440);
}

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function centsBetween(frequency: number, target: number): number {
  return 1200 * Math.log2(frequency / target);
}

export interface NoteInfo {
  midi: number;
  /** Desviación respecto a la nota más cercana, −50..+50 cents. */
  cents: number;
  nameEs: string;
  nameEn: string;
  octave: number;
}

export function describeFrequency(frequency: number): NoteInfo {
  const exact = frequencyToMidi(frequency);
  const midi = Math.round(exact);
  const pc = ((midi % 12) + 12) % 12;
  return {
    midi,
    cents: (exact - midi) * 100,
    nameEs: NOTE_NAMES_ES[pc],
    nameEn: NOTE_NAMES_EN[pc],
    octave: Math.floor(midi / 12) - 1,
  };
}

export interface GuitarString {
  /** Número de cuerda: 6 = la más gruesa. */
  number: number;
  nameEs: string;
  label: string;
  midi: number;
  frequency: number;
}

/** Afinación estándar: E2 A2 D3 G3 B3 E4. */
export const GUITAR_STRINGS: GuitarString[] = [
  { number: 6, nameEs: 'Mi', label: 'E2', midi: 40 },
  { number: 5, nameEs: 'La', label: 'A2', midi: 45 },
  { number: 4, nameEs: 'Re', label: 'D3', midi: 50 },
  { number: 3, nameEs: 'Sol', label: 'G3', midi: 55 },
  { number: 2, nameEs: 'Si', label: 'B3', midi: 59 },
  { number: 1, nameEs: 'Mi', label: 'E4', midi: 64 },
].map((s) => ({ ...s, frequency: midiToFrequency(s.midi) }));

/** La cuerda de la lista cuya nota está más cerca de la frecuencia (por defecto, la guitarra estándar). */
export function closestString<T extends { frequency: number }>(frequency: number, strings: T[]): T;
export function closestString(frequency: number): GuitarString;
export function closestString(frequency: number, strings: { frequency: number }[] = GUITAR_STRINGS) {
  let best = strings[0];
  let bestDist = Infinity;
  for (const s of strings) {
    const d = Math.abs(centsBetween(frequency, s.frequency));
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}
