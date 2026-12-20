import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, getInstrument, tuningNames } from './instruments';
import { centsBetween, closestString } from './notes';
import { detectPitchYin } from './yin';
import { buildTimeline, placeNote } from '../lessons/schema';
import { LESSONS } from '../lessons';
import { SONGS, findSong } from '../songs';

const SR = 48000;

/** Señal parecida a una cuerda grave: fundamental y varios armónicos. */
function stringLike(freq: number, n = 4096): Float32Array {
  const amps = [0.6, 0.9, 0.5, 0.35, 0.2, 0.1];
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    amps.forEach((a, k) => (v += a * Math.sin((2 * Math.PI * freq * (k + 1) * i) / SR + k)));
    b[i] = v * 0.3;
  }
  return b;
}

describe('instrumentos', () => {
  it('tienen el número de cuerdas esperado', () => {
    const count = Object.fromEntries(INSTRUMENTS.map((i) => [i.id, [i.strings.length, i.tuning.length]]));
    expect(count).toEqual({
      'acustica-6': [6, 6],
      'electrica-6': [6, 6],
      'guitarra-7': [7, 7],
      // 6 órdenes en la tablatura; en el afinador, 6 cuerdas + 4 de octava (las 2 agudas van al unísono).
      'guitarra-12': [6, 10],
      'bajo-4': [4, 4],
    });
  });

  it('numeran las cuerdas de la 1ª (aguda) a la más grave, sin claves repetidas', () => {
    for (const inst of INSTRUMENTS) {
      expect(inst.strings.map((s) => s.number)).toEqual(inst.strings.map((_, i) => i + 1));
      for (let i = 1; i < inst.strings.length; i++) expect(inst.strings[i].midi).toBeLessThan(inst.strings[i - 1].midi);
      expect(new Set(inst.tuning.map((t) => t.key)).size).toBe(inst.tuning.length);
    }
  });

  it('usan las afinaciones estándar', () => {
    expect(tuningNames(getInstrument('acustica-6'))).toBe('Mi La Re Sol Si Mi');
    expect(tuningNames(getInstrument('guitarra-7'))).toBe('Si Mi La Re Sol Si Mi');
    expect(tuningNames(getInstrument('bajo-4'))).toBe('Mi La Re Sol');
    expect(getInstrument('bajo-4').strings.map((s) => s.label)).toEqual(['G2', 'D2', 'A1', 'E1']);
    expect(getInstrument('guitarra-12').tuning.find((t) => t.key === '6-octava')?.label).toBe('E3');
  });

  it('un id desconocido vuelve a la guitarra acústica', () => {
    expect(getInstrument('ukelele').id).toBe('acustica-6');
  });

  it('el afinador reconoce la cuerda más grave del bajo y de la 7 cuerdas', () => {
    for (const id of ['bajo-4', 'guitarra-7'] as const) {
      const inst = getInstrument(id);
      const lowest = inst.strings[inst.strings.length - 1];
      const r = detectPitchYin(stringLike(lowest.frequency), SR, { minFrequency: inst.minFrequency, maxFrequency: inst.maxFrequency });
      expect(r).not.toBeNull();
      expect(Math.abs(centsBetween(r!.frequency, lowest.frequency))).toBeLessThan(5);
      expect(closestString(r!.frequency, inst.tuning).key).toBe(String(lowest.number));
    }
  });
});

describe('lecciones y canciones en cada instrumento', () => {
  const all = [...LESSONS, ...SONGS];

  it('en las guitarras de 6, 7 y 12 cuerdas las notas no cambian de sitio', () => {
    for (const lesson of all) {
      const original = buildTimeline(lesson, 1);
      for (const id of ['electrica-6', 'guitarra-7', 'guitarra-12'] as const) {
        expect(buildTimeline(lesson, 1, getInstrument(id))).toEqual(original);
      }
    }
  });

  it('en el bajo suenan una octava más grave y caben en sus 4 cuerdas', () => {
    const bass = getInstrument('bajo-4');
    for (const lesson of all) {
      const original = buildTimeline(lesson, 1);
      buildTimeline(lesson, 1, bass).forEach((n, i) => {
        expect(n.midi).toBe(original[i].midi - 12);
        expect(n.string).toBeGreaterThanOrEqual(1);
        expect(n.string).toBeLessThanOrEqual(4);
        expect(n.fret).toBeGreaterThanOrEqual(0);
        expect(n.fret).toBeLessThanOrEqual(15);
        expect(bass.strings[n.string - 1].midi + n.fret).toBe(n.midi);
      });
    }
  });

  it('en el bajo usa la cuerda al aire cuando la nota coincide (no la misma cuerda de la guitarra)', () => {
    const cucaracha = findSong('la-cucaracha')!;
    const first = buildTimeline(cucaracha, 1, getInstrument('bajo-4'))[0];
    expect(first).toMatchObject({ string: 1, fret: 0, midi: 43 }); // Sol3 de guitarra → Sol2 al aire en el bajo
  });

  it('elige el traste más bajo y sube de octava una nota que no cabe', () => {
    const bass = getInstrument('bajo-4');
    expect(placeNote(43, bass)).toEqual({ string: 1, fret: 0, midi: 43 }); // Sol al aire
    expect(placeNote(16, bass).midi).toBe(28); // Mi demasiado grave → Mi1 al aire
  });
});

describe('canciones', () => {
  it('se cargan todas, ordenadas por dificultad y con fuente de dominio público', () => {
    expect(SONGS.length).toBe(7);
    expect(SONGS.map((s) => s.level)).toEqual([...SONGS.map((s) => s.level)].sort((a, b) => a - b));
    for (const s of SONGS) expect(s.credit).toMatch(/dominio público/);
  });

  it('sus ids no chocan con los de las lecciones', () => {
    for (const s of SONGS) expect(LESSONS.some((l) => l.id === s.id)).toBe(false);
    expect(findSong('cumpleanos-feliz')?.title).toBe('Cumpleaños feliz');
  });
});
