import { centsBetween } from '../audio/notes';
import type { TimedNote } from '../lessons/schema';
import { HIT_WINDOW, judgeTiming, type Judgement } from './scoring';

export interface HitEvent {
  noteIndex: number;
  judgement: Judgement;
  /** Adelanto (−) o retraso (+) en segundos; null si se falló. */
  dt: number | null;
}

/** Tiempo extra para que el tono se estabilice tras el ataque. */
const PITCH_GRACE = 0.18;

/**
 * Decide, cuadro a cuadro, qué notas se tocaron bien.
 * Una nota cuenta si hubo un ataque cerca de su momento y el tono
 * coincide (±tolerancia en cents) durante dos cuadros seguidos.
 * Cada ataque solo puede usarse para una nota.
 */
export class HitDetector {
  readonly judgements: (Judgement | null)[];
  private next = 0;
  private lastOnset = -Infinity;
  private consumedOnset = -Infinity;
  private prevFreq: number | null = null;

  constructor(
    private readonly notes: TimedNote[],
    private readonly window = HIT_WINDOW,
    private readonly toleranceCents = 50,
  ) {
    this.judgements = notes.map(() => null);
  }

  /** t: tiempo de la canción (s) ya compensado; freq: tono crudo o null. */
  update(t: number, freq: number | null, onset: boolean): HitEvent[] {
    const events: HitEvent[] = [];
    if (onset) this.lastOnset = t;

    if (freq !== null && this.prevFreq !== null && this.lastOnset > this.consumedOnset) {
      let best = -1;
      let bestDist = Infinity;
      for (let i = this.next; i < this.notes.length && this.notes[i].time - this.window <= t; i++) {
        if (this.judgements[i] !== null) continue;
        const n = this.notes[i];
        const dist = Math.abs(this.lastOnset - n.time);
        if (dist > this.window) continue;
        if (Math.abs(centsBetween(freq, n.frequency)) > this.toleranceCents) continue;
        if (Math.abs(centsBetween(this.prevFreq, n.frequency)) > this.toleranceCents) continue;
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
      if (best >= 0) {
        const dt = this.lastOnset - this.notes[best].time;
        const judgement = judgeTiming(dt);
        this.judgements[best] = judgement;
        this.consumedOnset = this.lastOnset;
        events.push({ noteIndex: best, judgement, dt });
      }
    }
    this.prevFreq = freq;

    while (
      this.next < this.notes.length &&
      (this.judgements[this.next] !== null || t > this.notes[this.next].time + this.window + PITCH_GRACE)
    ) {
      if (this.judgements[this.next] === null) {
        this.judgements[this.next] = 'miss';
        events.push({ noteIndex: this.next, judgement: 'miss', dt: null });
      }
      this.next++;
    }
    return events;
  }

  /** Marca como falladas las notas que quedaron sin tocar. */
  finish(): HitEvent[] {
    const events: HitEvent[] = [];
    this.judgements.forEach((j, i) => {
      if (j === null) {
        this.judgements[i] = 'miss';
        events.push({ noteIndex: i, judgement: 'miss', dt: null });
      }
    });
    this.next = this.notes.length;
    return events;
  }
}
