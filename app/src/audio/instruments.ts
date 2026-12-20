import { NOTE_NAMES_EN, NOTE_NAMES_ES, midiToFrequency, type GuitarString } from './notes';

export type InstrumentId = 'acustica-6' | 'electrica-6' | 'guitarra-7' | 'guitarra-12' | 'bajo-4';

/** Una cuerda que se afina en el afinador (en la de 12 cuerdas incluye las de octava). */
export interface TuningString extends GuitarString {
  /** Identificador único dentro del instrumento (p. ej. «6» o «6-octava»). */
  key: string;
  /** Aclaración opcional, p. ej. «octava». */
  detail?: string;
}

export interface Instrument {
  id: InstrumentId;
  name: string;
  /** Cuerdas (u órdenes, en la de 12) de la 1ª, la más aguda, a la más grave. Las usa la tablatura. */
  strings: GuitarString[];
  /** Lo que se afina una por una, de la más grave a la más aguda. */
  tuning: TuningString[];
  /** Semitonos que se suben o bajan las lecciones (escritas para guitarra de 6). El bajo suena una octava abajo. */
  octaveShift: number;
  /** Rango de búsqueda del detector de tono, en Hz. */
  minFrequency: number;
  maxFrequency: number;
  /** Consejo que se muestra en el afinador. */
  tip: string;
  /** Si la sección de acordes tiene sentido para este instrumento. */
  chords: boolean;
}

/** Crea una cuerda a partir de su número y su nota (midi). */
function makeString(number: number, midi: number): GuitarString {
  const pc = midi % 12;
  return {
    number,
    nameEs: NOTE_NAMES_ES[pc],
    label: `${NOTE_NAMES_EN[pc]}${Math.floor(midi / 12) - 1}`,
    midi,
    frequency: midiToFrequency(midi),
  };
}

/** Cuerdas a partir de sus notas, de la 1ª (aguda) a la más grave. */
function makeStrings(midis: number[]): GuitarString[] {
  return midis.map((midi, i) => makeString(i + 1, midi));
}

/** Lista para el afinador: de la más grave a la más aguda, como se afina normalmente. */
function tuningOf(strings: GuitarString[]): TuningString[] {
  return [...strings].reverse().map((s) => ({ ...s, key: String(s.number) }));
}

const STANDARD = makeStrings([64, 59, 55, 50, 45, 40]); // E4 B3 G3 D3 A2 E2
const SEVEN = makeStrings([64, 59, 55, 50, 45, 40, 35]); // + B1
const BASS = makeStrings([43, 38, 33, 28]); // G2 D2 A1 E1

/**
 * Guitarra de 12 cuerdas: 6 órdenes (pares). Las 4 órdenes graves llevan una cuerda
 * una octava más aguda; las 2 agudas van al unísono, así que se afinan igual.
 */
function twelveTuning(): TuningString[] {
  const list: TuningString[] = [];
  for (const s of [...STANDARD].reverse()) {
    list.push({ ...s, key: String(s.number) });
    if (s.number >= 3) {
      const octave = makeString(s.number, s.midi + 12);
      list.push({ ...octave, key: `${s.number}-octava`, detail: 'octava' });
    }
  }
  return list;
}

export const INSTRUMENTS: Instrument[] = [
  {
    id: 'acustica-6',
    name: 'Guitarra acústica (6 cuerdas)',
    strings: STANDARD,
    tuning: tuningOf(STANDARD),
    octaveShift: 0,
    minFrequency: 70,
    maxFrequency: 1100,
    tip: 'Pon el móvil o el portátil cerca de la boca de la guitarra.',
    chords: true,
  },
  {
    id: 'electrica-6',
    name: 'Guitarra eléctrica (6 cuerdas)',
    strings: STANDARD,
    tuning: tuningOf(STANDARD),
    octaveShift: 0,
    minFrequency: 70,
    maxFrequency: 1100,
    tip: 'Usa sonido limpio (sin distorsión) y acerca el micrófono al amplificador. Sin amplificador, acércalo a las cuerdas.',
    chords: true,
  },
  {
    id: 'guitarra-7',
    name: 'Guitarra de 7 cuerdas',
    strings: SEVEN,
    tuning: tuningOf(SEVEN),
    octaveShift: 0,
    minFrequency: 55,
    maxFrequency: 1100,
    tip: 'La 7ª cuerda es un Si grave. Las lecciones usan las 6 de siempre.',
    chords: true,
  },
  {
    id: 'guitarra-12',
    name: 'Guitarra de 12 cuerdas',
    strings: STANDARD,
    tuning: twelveTuning(),
    octaveShift: 0,
    minFrequency: 70,
    maxFrequency: 1100,
    tip: 'Afina cada cuerda por separado: apaga con un dedo la otra cuerda del par. Las de octava suenan una octava más agudas.',
    chords: true,
  },
  {
    id: 'bajo-4',
    name: 'Bajo eléctrico (4 cuerdas)',
    strings: BASS,
    tuning: tuningOf(BASS),
    octaveShift: -12,
    minFrequency: 35,
    maxFrequency: 500,
    tip: 'Las notas graves tardan un poco más en reconocerse: deja sonar la cuerda.',
    chords: false,
  },
];

export const DEFAULT_INSTRUMENT_ID: InstrumentId = 'acustica-6';

export function isInstrumentId(value: unknown): value is InstrumentId {
  return INSTRUMENTS.some((i) => i.id === value);
}

/** Devuelve el instrumento, o la guitarra acústica si el id no existe. */
export function getInstrument(id: string | undefined): Instrument {
  return INSTRUMENTS.find((i) => i.id === id) ?? INSTRUMENTS[0];
}

/** Nombres de las cuerdas al aire, de la más grave a la más aguda (p. ej. «Mi La Re Sol Si Mi»). */
export function tuningNames(inst: Instrument): string {
  return [...inst.strings].reverse().map((s) => s.nameEs).join(' ');
}
