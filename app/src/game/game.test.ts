import { describe, expect, it } from 'vitest';
import { LESSONS } from '../lessons';
import { buildTimeline, validateLesson, type Lesson } from '../lessons/schema';
import { judgeTiming, summarize } from './scoring';
import { HitDetector } from './hitDetector';
import { OnsetDetector } from '../audio/onset';
import { midiToFrequency } from '../audio/notes';
import { buildPath, totalStars } from '../lessons/path';
import { computeLatency } from './calibration';

const sample: Lesson = {
  id: 'prueba',
  title: 'Prueba',
  description: '',
  level: 1,
  order: 1,
  bpm: 60,
  credit: 'test',
  notes: [
    { beat: 1, string: 5, fret: 0 },
    { beat: 2, string: 4, fret: 0 },
    { beat: 3, string: 4, fret: 0 },
  ],
};

describe('lecciones', () => {
  it('hay lecciones y todas son válidas', () => {
    expect(LESSONS.length).toBeGreaterThanOrEqual(8);
  });
  it('todas las notas de las lecciones están en la guitarra (Mi2 a Mi5)', () => {
    for (const l of LESSONS) {
      for (const n of buildTimeline(l, 1)) {
        expect(n.midi).toBeGreaterThanOrEqual(40);
        expect(n.midi).toBeLessThanOrEqual(76);
      }
    }
  });
  it('los id no se repiten', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  });
  it('detecta errores en una lección mal escrita', () => {
    const errs = validateLesson({ ...sample, bpm: 5, notes: [{ beat: 2, string: 7, fret: 0 }, { beat: 1, string: 1, fret: 20 }] });
    expect(errs.length).toBeGreaterThanOrEqual(3);
    expect(validateLesson(sample)).toEqual([]);
  });
  it('convierte tiempos a segundos según la velocidad', () => {
    const t = buildTimeline(sample, 0.5);
    expect(t[0].time).toBeCloseTo(2); // beat 1 a 30 ppm
    expect(t[0].frequency).toBeCloseTo(110, 1); // La2
    expect(t[1].midi).toBe(50); // Re3
  });
});

describe('ruta de aprendizaje', () => {
  const ls = [1, 2, 3].map((n) => ({ ...sample, id: `l${n}`, order: n, title: `L${n}` }));
  it('al empezar solo la primera está abierta', () => {
    const p = buildPath(ls, () => null);
    expect(p.map((s) => s.state)).toEqual(['current', 'locked', 'locked']);
    expect(p[1].requires?.id).toBe('l1');
  });
  it('1 estrella abre la siguiente; 0 estrellas no', () => {
    const best: Record<string, { stars: number; percent: number }> = { l1: { stars: 1, percent: 45 } };
    expect(buildPath(ls, (id) => best[id] ?? null).map((s) => s.state)).toEqual(['done', 'current', 'locked']);
    best.l2 = { stars: 0, percent: 20 };
    expect(buildPath(ls, (id) => best[id] ?? null).map((s) => s.state)).toEqual(['done', 'current', 'locked']);
    best.l2 = { stars: 3, percent: 95 };
    const p = buildPath(ls, (id) => best[id] ?? null);
    expect(p.map((s) => s.state)).toEqual(['done', 'done', 'current']);
    expect(totalStars(p)).toBe(4);
  });
});

describe('calibración del retraso', () => {
  const clicks = [1, 1.75, 2.5, 3.25, 4, 4.75, 5.5, 6.25];
  it('mide el retraso típico (mediana) aunque haya una pulsación desviada', () => {
    const onsets = clicks.map((c, i) => c + (i === 3 ? 0.3 : 0.06));
    expect(computeLatency(clicks, onsets)).toEqual({ latencyMs: 60, matched: 8 });
  });
  it('no inventa un resultado con muy pocas pulsaciones', () => {
    expect(computeLatency(clicks, [1.05, 1.8])).toBeNull();
  });
  it('nunca da un retraso negativo', () => {
    expect(computeLatency(clicks, clicks.map((c) => c - 0.05))!.latencyMs).toBe(0);
  });
});

describe('puntaje', () => {
  it('califica por precisión de tiempo', () => {
    expect(judgeTiming(0.05)).toBe('perfect');
    expect(judgeTiming(-0.15)).toBe('good');
    expect(judgeTiming(0.4)).toBe('miss');
  });
  it('estrellas según porcentaje', () => {
    expect(summarize(['perfect', 'perfect', 'perfect']).stars).toBe(3);
    expect(summarize(['perfect', 'good', 'perfect']).percent).toBe(87);
    expect(summarize(['perfect', 'good', 'perfect']).stars).toBe(2);
    expect(summarize(['miss', 'miss', 'good']).stars).toBe(0);
  });
});

describe('OnsetDetector', () => {
  it('detecta el ataque y no lo repite mientras la nota suena', () => {
    const d = new OnsetDetector();
    const hits = [0.001, 0.001, 0.08, 0.07, 0.065, 0.06].map((lvl, i) => d.push(lvl, i / 60));
    expect(hits.filter(Boolean).length).toBe(1);
    expect(hits[2]).toBe(true);
  });
  it('detecta una nota repetida cuando el volumen vuelve a subir', () => {
    const d = new OnsetDetector();
    let count = 0;
    for (let i = 0; i < 120; i++) {
      const t = i / 60;
      const lvl = i < 5 ? 0.001 : i < 60 ? 0.08 * Math.exp(-(i - 5) / 30) : 0.08 * Math.exp(-(i - 60) / 30);
      if (d.push(lvl, t)) count++;
    }
    expect(count).toBe(2);
  });
});

/** Simula el micrófono cuadro a cuadro (60 por segundo). */
function simulate(detector: HitDetector, plucks: { at: number; freq: number }[], until: number) {
  const dt = 1 / 60;
  for (let t = 0; t <= until; t += dt) {
    const active = [...plucks].reverse().find((p) => t >= p.at);
    const onset = plucks.some((p) => t >= p.at && t - p.at < dt);
    // el tono se estabiliza 50 ms después del ataque
    const freq = active && t - active.at > 0.05 ? active.freq : null;
    detector.update(t, freq, onset);
  }
  detector.finish();
  return detector.judgements;
}

describe('HitDetector', () => {
  const timeline = buildTimeline(sample, 1); // notas en 1 s, 2 s y 3 s
  const A2 = midiToFrequency(45);
  const D3 = midiToFrequency(50);

  it('todo a tiempo: tres perfectas (incluida la nota repetida)', () => {
    const j = simulate(new HitDetector(timeline), [
      { at: 1.02, freq: A2 },
      { at: 2.0, freq: D3 },
      { at: 3.03, freq: D3 },
    ], 4);
    expect(j).toEqual(['perfect', 'perfect', 'perfect']);
  });

  it('un poco tarde cuenta como «bien»', () => {
    const j = simulate(new HitDetector(timeline), [{ at: 1.15, freq: A2 }], 4);
    expect(j[0]).toBe('good');
  });

  it('nota equivocada o sin tocar: fallada', () => {
    const j = simulate(new HitDetector(timeline), [{ at: 1.0, freq: midiToFrequency(47) }], 4);
    expect(j).toEqual(['miss', 'miss', 'miss']);
  });

  it('la nota repetida necesita un nuevo ataque', () => {
    // solo se toca una vez el Re y se deja sonar: la segunda nota no cuenta
    const j = simulate(new HitDetector(timeline), [
      { at: 1.0, freq: A2 },
      { at: 2.0, freq: D3 },
    ], 4);
    expect(j).toEqual(['perfect', 'perfect', 'miss']);
  });
});
