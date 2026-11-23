/**
 * Calibración del retraso: compara cuándo sonaron los clics del metrónomo
 * con cuándo el micrófono detectó tu pulsación. La mediana de esas diferencias
 * es el retraso que hay que compensar.
 */
export interface CalibrationResult {
  /** Retraso a compensar, en ms (redondeado a 10 y limitado a 0..250). */
  latencyMs: number;
  /** Cuántos clics tuvieron una pulsación cerca. */
  matched: number;
}

/** Ventana alrededor de cada clic para aceptar la pulsación (s). */
const WINDOW = 0.35;
/** Mínimo de pulsaciones válidas para confiar en el resultado. */
export const MIN_MATCHES = 4;

export function computeLatency(clicks: number[], onsets: number[]): CalibrationResult | null {
  const offsets: number[] = [];
  const used = new Set<number>();
  for (const c of clicks) {
    let best = -1;
    let bestDist = Infinity;
    onsets.forEach((o, i) => {
      const d = Math.abs(o - c);
      if (!used.has(i) && d <= WINDOW && d < bestDist) {
        best = i;
        bestDist = d;
      }
    });
    if (best >= 0) {
      used.add(best);
      offsets.push(onsets[best] - c);
    }
  }
  if (offsets.length < MIN_MATCHES) return null;
  offsets.sort((a, b) => a - b);
  const mid = Math.floor(offsets.length / 2);
  const median = offsets.length % 2 ? offsets[mid] : (offsets[mid - 1] + offsets[mid]) / 2;
  const latencyMs = Math.min(250, Math.max(0, Math.round((median * 1000) / 10) * 10));
  return { latencyMs, matched: offsets.length };
}
