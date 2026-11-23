import { chordScore } from '../audio/chroma';
import type { Judgement } from './scoring';

export interface ChordSlot {
  /** Inicio y fin del turno de este acorde, en segundos de canción. */
  start: number;
  end: number;
  /** Notas del acorde que toca ahora y del otro acorde del ejercicio. */
  targetPcs: number[];
  otherPcs: number[];
}

export interface SlotEvent {
  slotIndex: number;
  judgement: Judgement;
}

/** Se acepta rasguear un poco antes de que cambie el acorde. */
const EARLY = 0.25;
/** Mínimo parecido con el acorde correcto. */
const MIN_SCORE = 0.6;
/** Parte de los cuadros con sonido que deben reconocerse como el acorde correcto. */
const MIN_SHARE = 0.4;

/**
 * Califica cada cambio de acorde: el acorde debe reconocerse en buena parte
 * del turno; es «perfecto» si además se rasgueó a tiempo al cambiar.
 */
export class ChordChangeJudge {
  readonly judgements: (Judgement | null)[];
  private readonly acc: { voiced: number; wins: number; onsetAt: number | null }[];

  constructor(private readonly slots: ChordSlot[]) {
    this.judgements = slots.map(() => null);
    this.acc = slots.map(() => ({ voiced: 0, wins: 0, onsetAt: null }));
  }

  update(t: number, chroma: number[] | null, onset: boolean): SlotEvent[] {
    const events: SlotEvent[] = [];
    const i = this.slots.findIndex((s) => t >= s.start - EARLY && t < s.end - EARLY);
    if (i >= 0 && this.judgements[i] === null) {
      const a = this.acc[i];
      const s = this.slots[i];
      if (onset && a.onsetAt === null) a.onsetAt = t;
      if (chroma) {
        a.voiced++;
        const target = chordScore(chroma, s.targetPcs);
        const other = chordScore(chroma, s.otherPcs);
        if (target >= MIN_SCORE && target > other + 0.02) a.wins++;
      }
    }
    this.slots.forEach((s, k) => {
      if (this.judgements[k] === null && t >= s.end - EARLY) events.push(this.judge(k));
    });
    return events;
  }

  finish(): SlotEvent[] {
    const events: SlotEvent[] = [];
    this.judgements.forEach((j, k) => {
      if (j === null) events.push(this.judge(k));
    });
    return events;
  }

  private judge(k: number): SlotEvent {
    const a = this.acc[k];
    const s = this.slots[k];
    const correct = a.voiced >= 3 && a.wins / a.voiced >= MIN_SHARE;
    let judgement: Judgement = 'miss';
    if (correct) judgement = a.onsetAt !== null && a.onsetAt - s.start <= EARLY ? 'perfect' : 'good';
    this.judgements[k] = judgement;
    return { slotIndex: k, judgement };
  }
}
