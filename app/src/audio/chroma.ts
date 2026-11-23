/**
 * Perfil de 12 notas (cromagrama) a partir del espectro del micrófono:
 * cuánta energía hay en cada nota (Do, Do♯ … Si) sin importar la octava.
 * Sirve para reconocer acordes, donde suenan varias notas a la vez.
 */
export function chromaFromSpectrum(
  db: Float32Array,
  sampleRate: number,
  fftSize: number,
  minFrequency = 75,
  maxFrequency = 1300,
): number[] | null {
  const binHz = sampleRate / fftSize;
  const k0 = Math.max(1, Math.floor(minFrequency / binHz));
  const k1 = Math.min(db.length - 1, Math.ceil(maxFrequency / binHz));
  let maxDb = -Infinity;
  for (let k = k0; k <= k1; k++) if (db[k] > maxDb) maxDb = db[k];
  if (!Number.isFinite(maxDb) || maxDb < -75) return null;
  const floor = maxDb - 40;
  const chroma = new Array<number>(12).fill(0);
  for (let k = k0; k <= k1; k++) {
    if (db[k] < floor) continue;
    const midi = 69 + 12 * Math.log2((k * binHz) / 440);
    const nearest = Math.round(midi);
    if (Math.abs(midi - nearest) > 0.35) continue;
    chroma[((nearest % 12) + 12) % 12] += 10 ** (db[k] / 20);
  }
  const max = Math.max(...chroma);
  return max > 0 ? chroma.map((v) => v / max) : null;
}

/** Parecido (0..1) entre el cromagrama y las notas del acorde. */
export function chordScore(chroma: number[], pitchClasses: number[]): number {
  let dot = 0;
  let norm = 0;
  for (let i = 0; i < 12; i++) norm += chroma[i] * chroma[i];
  for (const pc of pitchClasses) dot += chroma[pc];
  if (norm === 0) return 0;
  return dot / (Math.sqrt(norm) * Math.sqrt(pitchClasses.length));
}

/** El acorde que más se parece a lo que suena. */
export function bestMatch<T>(chroma: number[], options: { item: T; pcs: number[] }[]): { item: T; score: number } | null {
  let best: { item: T; score: number } | null = null;
  for (const o of options) {
    const score = chordScore(chroma, o.pcs);
    if (!best || score > best.score) best = { item: o.item, score };
  }
  return best;
}
