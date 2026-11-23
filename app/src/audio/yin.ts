/**
 * Detección de tono con el algoritmo YIN (de Cheveigné y Kawahara, 2002).
 * Función pura: recibe una ventana de muestras y devuelve la frecuencia
 * fundamental estimada, o null si la señal no tiene un tono claro.
 */
export interface PitchResult {
  /** Frecuencia fundamental en Hz. */
  frequency: number;
  /** 0..1: qué tan periódica es la señal (1 = tono perfecto). */
  clarity: number;
}

export interface YinOptions {
  /** Umbral de la diferencia normalizada (más bajo = más exigente). */
  threshold?: number;
  /** Frecuencia más grave a buscar (Hz). Mi2 de la guitarra ≈ 82 Hz. */
  minFrequency?: number;
  /** Frecuencia más aguda a buscar (Hz). */
  maxFrequency?: number;
}

/** Volumen medio (raíz cuadrática media) de la ventana. */
export function rms(buf: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / buf.length);
}

export function detectPitchYin(
  buf: Float32Array,
  sampleRate: number,
  options: YinOptions = {},
): PitchResult | null {
  const threshold = options.threshold ?? 0.12;
  const minF = options.minFrequency ?? 70;
  const maxF = options.maxFrequency ?? 1100;

  const tauMax = Math.min(Math.floor(sampleRate / minF), Math.floor(buf.length / 2));
  const tauMin = Math.max(2, Math.floor(sampleRate / maxF));
  const windowSize = buf.length - tauMax;
  if (windowSize <= 0 || tauMax <= tauMin) return null;

  // Paso 1-2: función de diferencia d(τ).
  const diff = new Float32Array(tauMax + 2);
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let j = 0; j < windowSize; j++) {
      const delta = buf[j] - buf[j + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // Paso 3: diferencia normalizada acumulada d'(τ).
  const cmnd = new Float32Array(tauMax + 2);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    running += diff[tau];
    cmnd[tau] = running === 0 ? 1 : (diff[tau] * tau) / running;
  }

  // Paso 4: primer mínimo por debajo del umbral.
  let tauEstimate = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= tauMax && cmnd[tau + 1] < cmnd[tau]) tau++;
      tauEstimate = tau;
      break;
    }
  }
  if (tauEstimate === -1) return null;

  // Paso 5: interpolación parabólica para precisión por debajo de una muestra.
  let refined = tauEstimate;
  if (tauEstimate > 1 && tauEstimate < tauMax) {
    const s0 = cmnd[tauEstimate - 1];
    const s1 = cmnd[tauEstimate];
    const s2 = cmnd[tauEstimate + 1];
    const denom = s0 + s2 - 2 * s1;
    if (denom !== 0) refined = tauEstimate + (s0 - s2) / (2 * denom);
  }

  return { frequency: sampleRate / refined, clarity: Math.max(0, 1 - cmnd[tauEstimate]) };
}
