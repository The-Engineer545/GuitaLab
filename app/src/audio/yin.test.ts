import { describe, expect, it } from 'vitest';
import { detectPitchYin } from './yin';
import { GUITAR_STRINGS, centsBetween, closestString, describeFrequency } from './notes';
import { PitchSmoother } from './smoother';

const SR = 48000;
const N = 4096;

function sine(freq: number, sr = SR, n = N): Float32Array {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = 0.5 * Math.sin((2 * Math.PI * freq * i) / sr);
  return b;
}

/** Señal parecida a una cuerda: varios armónicos, el 2.º más fuerte que el 1.º. */
function stringLike(freq: number, sr = SR, n = N): Float32Array {
  const amps = [0.6, 0.9, 0.5, 0.35, 0.2, 0.1];
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    amps.forEach((a, k) => (v += a * Math.sin((2 * Math.PI * freq * (k + 1) * i) / sr + k)));
    b[i] = v * 0.3;
  }
  return b;
}

describe('detectPitchYin', () => {
  for (const s of GUITAR_STRINGS) {
    it(`detecta la cuerda ${s.number} (${s.label}) con tono puro a ±1 cent`, () => {
      const r = detectPitchYin(sine(s.frequency), SR);
      expect(r).not.toBeNull();
      expect(Math.abs(centsBetween(r!.frequency, s.frequency))).toBeLessThan(1);
    });
    it(`detecta la cuerda ${s.number} (${s.label}) con armónicos, sin saltar de octava`, () => {
      const r = detectPitchYin(stringLike(s.frequency), SR);
      expect(r).not.toBeNull();
      expect(Math.abs(centsBetween(r!.frequency, s.frequency))).toBeLessThan(2);
    });
  }

  it('funciona también a 44,1 kHz', () => {
    const r = detectPitchYin(stringLike(82.41, 44100), 44100);
    expect(Math.abs(centsBetween(r!.frequency, 82.41))).toBeLessThan(2);
  });

  it('distingue una cuerda desafinada 20 cents', () => {
    const f = 110 * 2 ** (20 / 1200);
    const r = detectPitchYin(stringLike(f), SR);
    expect(centsBetween(r!.frequency, 110)).toBeGreaterThan(18);
    expect(centsBetween(r!.frequency, 110)).toBeLessThan(22);
  });

  it('no inventa una nota en ruido blanco', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const b = new Float32Array(N).map(() => rand() * 0.3);
    expect(detectPitchYin(b, SR)).toBeNull();
  });
});

describe('notas', () => {
  it('La4 = 440 Hz', () => {
    const n = describeFrequency(440);
    expect(n.nameEs).toBe('La');
    expect(n.octave).toBe(4);
    expect(Math.abs(n.cents)).toBeLessThan(0.01);
  });
  it('reconoce Mi2 y la cuerda más cercana', () => {
    expect(describeFrequency(82.41).nameEs).toBe('Mi');
    expect(closestString(84).number).toBe(6);
    expect(closestString(240).number).toBe(2);
  });
});

describe('PitchSmoother', () => {
  it('ignora una lectura suelta errónea', () => {
    const s = new PitchSmoother(5, 3);
    [110, 110.2, 109.9, 112, 110.1].forEach((f) => s.push(f));
    expect(Math.abs(s.current()! - 110)).toBeLessThan(0.3);
  });
  it('suelta la nota tras varios silencios', () => {
    const s = new PitchSmoother(5, 2);
    s.push(110);
    s.push(null);
    s.push(null);
    expect(s.current()).toBe(110);
    s.push(null);
    expect(s.current()).toBeNull();
  });
});
