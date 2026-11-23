import { describe, expect, it } from 'vitest';
import { CHORDS, CHORD_EXERCISES, chordMidis, findChord, pitchClassesOf, validateChord } from '../chords';
import { bestMatch, chordScore, chromaFromSpectrum } from '../audio/chroma';
import { midiToFrequency } from '../audio/notes';
import { ChordChangeJudge } from './chordJudge';

const SR = 48000;
const FFT = 16384;

/** Espectro sintético (dB) de un acorde rasgueado: cada cuerda con 4 armónicos. */
function chordSpectrum(midis: number[]): Float32Array {
  const db = new Float32Array(FFT / 2).fill(-110);
  const binHz = SR / FFT;
  for (const m of midis) {
    const f0 = midiToFrequency(m);
    [1, 0.5, 0.3, 0.15].forEach((amp, h) => {
      const k = Math.round((f0 * (h + 1)) / binHz);
      if (k < db.length) {
        const v = 20 * Math.log10(amp * 0.05);
        db[k] = Math.max(db[k], v);
        if (k + 1 < db.length) db[k + 1] = Math.max(db[k + 1], v - 8);
      }
    });
  }
  return db;
}

const OPTIONS = CHORDS.map((c) => ({ item: c, pcs: pitchClassesOf(c) }));

describe('datos de acordes', () => {
  it('todos los acordes son válidos', () => {
    for (const c of CHORDS) expect(validateChord(c), c.id).toEqual([]);
  });
  it('los ejercicios usan acordes que existen', () => {
    for (const e of CHORD_EXERCISES) for (const id of e.chords) expect(findChord(id), id).toBeDefined();
  });
  it('Mi menor = Mi, Sol, Si; Do mayor = Do, Mi, Sol', () => {
    expect(pitchClassesOf(findChord('em')!)).toEqual([4, 7, 11]);
    expect(pitchClassesOf(findChord('c')!)).toEqual([0, 4, 7]);
    expect(pitchClassesOf(findChord('d')!)).toEqual([2, 6, 9]);
  });
});

describe('reconocimiento de acordes (cromagrama)', () => {
  for (const c of CHORDS) {
    it(`reconoce ${c.short} entre los 8 acordes`, () => {
      const chroma = chromaFromSpectrum(chordSpectrum(chordMidis(c)), SR, FFT)!;
      expect(chroma).not.toBeNull();
      expect(bestMatch(chroma, OPTIONS)!.item.id).toBe(c.id);
    });
  }
  it('distingue Mi menor de Mi mayor', () => {
    const chroma = chromaFromSpectrum(chordSpectrum(chordMidis(findChord('em')!)), SR, FFT)!;
    expect(chordScore(chroma, pitchClassesOf(findChord('em')!))).toBeGreaterThan(chordScore(chroma, pitchClassesOf(findChord('e')!)));
  });
  it('en silencio no devuelve nada', () => {
    expect(chromaFromSpectrum(new Float32Array(FFT / 2).fill(-120), SR, FFT)).toBeNull();
  });
});

describe('ChordChangeJudge', () => {
  const em = findChord('em')!;
  const am = findChord('am')!;
  const emChroma = chromaFromSpectrum(chordSpectrum(chordMidis(em)), SR, FFT)!;
  const amChroma = chromaFromSpectrum(chordSpectrum(chordMidis(am)), SR, FFT)!;
  const slots = [0, 1, 2].map((i) => ({
    start: i * 2,
    end: (i + 1) * 2,
    targetPcs: pitchClassesOf(i % 2 ? am : em),
    otherPcs: pitchClassesOf(i % 2 ? em : am),
  }));

  function run(play: (t: number) => { chroma: number[] | null; onset: boolean }) {
    const judge = new ChordChangeJudge(slots);
    for (let t = -0.5; t <= 6.2; t += 1 / 60) {
      const p = play(t);
      judge.update(t, p.chroma, p.onset);
    }
    judge.finish();
    return judge.judgements;
  }

  it('cambios correctos y a tiempo: todo perfecto', () => {
    const j = run((t) => {
      const slot = Math.floor((t + 0.1) / 2);
      const onset = [0, 2, 4].some((s) => Math.abs(t - (s - 0.05)) < 1 / 120);
      return { chroma: t < -0.1 ? null : slot % 2 ? amChroma : emChroma, onset };
    });
    expect(j).toEqual(['perfect', 'perfect', 'perfect']);
  });

  it('si no cambias de acorde, los turnos del otro acorde fallan', () => {
    // un solo rasgueo al principio: el 3.er turno suena bien pero sin rasguear a tiempo
    const j = run((t) => ({ chroma: t < 0 ? null : emChroma, onset: Math.abs(t) < 1 / 120 }));
    expect(j).toEqual(['perfect', 'miss', 'good']);
  });

  it('cambio tardío cuenta como «tarde»', () => {
    const j = run((t) => {
      const lateSlot1 = t >= 2.6 && t < 4 - 0.25;
      const chroma = t < 0 ? null : t < 2.6 ? emChroma : lateSlot1 ? amChroma : t < 4 ? amChroma : emChroma;
      const onset = [0, 2.6, 3.95].some((s) => Math.abs(t - s) < 1 / 120);
      return { chroma, onset };
    });
    expect(j[1]).toBe('good');
  });
});
