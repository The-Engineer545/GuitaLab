import { detectPitchYin, rms } from './yin';
import { PitchSmoother } from './smoother';
import { OnsetDetector } from './onset';
import { chromaFromSpectrum } from './chroma';

export interface PitchReading {
  /** Frecuencia estabilizada (para el afinador), o null si no se oye ninguna nota. */
  frequency: number | null;
  /** Frecuencia de este cuadro sin suavizar (para calificar a tiempo). */
  raw: number | null;
  /** true si en este cuadro se pulsó una cuerda. */
  onset: boolean;
  /** Volumen de entrada 0..1 (aprox.). */
  level: number;
  /** Reloj de audio, en segundos. */
  time: number;
  /** Energía de cada una de las 12 notas (solo en modo acordes), o null. */
  chroma: number[] | null;
}

export interface TrackerOptions {
  /** Calcular también el perfil de 12 notas para reconocer acordes. */
  chords?: boolean;
  /** Nota más grave a buscar, en Hz (70 por defecto; menos para el bajo o la 7 cuerdas). */
  minFrequency?: number;
  /** Nota más aguda a buscar, en Hz (1100 por defecto). */
  maxFrequency?: number;
}

export type MicErrorKind = 'insecure' | 'unsupported' | 'denied' | 'not-found' | 'busy' | 'unknown';

export class MicError extends Error {
  constructor(public readonly kind: MicErrorKind, message: string) {
    super(message);
  }
}

/** Volumen mínimo para considerar que hay sonido (puerta de ruido). */
const NOISE_GATE = 0.008;
/** Muestras recientes para detectar ataques rápido (~21 ms). */
const ONSET_WINDOW = 1024;

/**
 * Escucha el micrófono y estima el tono en cada cuadro de animación.
 * El audio solo se analiza en memoria: nunca se graba, guarda ni envía.
 */
export class PitchTracker {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private spectrum: AnalyserNode | null = null;
  private raf = 0;
  private readonly smoother = new PitchSmoother();
  private readonly onsets = new OnsetDetector();

  /** El contexto de audio activo (para programar el metrónomo en el mismo reloj). */
  get context(): AudioContext | null {
    return this.ctx;
  }

  async start(onReading: (r: PitchReading) => void, options: TrackerOptions = {}): Promise<void> {
    if (!window.isSecureContext) {
      throw new MicError('insecure', 'El micrófono solo funciona en una página segura (https) o en tu propio equipo.');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new MicError('unsupported', 'Este navegador no permite usar el micrófono. Prueba con Chrome, Edge, Firefox o Safari actualizados.');
    }
    const Ctx: typeof AudioContext =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    // Se crea dentro del toque del usuario (requisito de Safari/iPhone).
    this.ctx = new Ctx();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
    } catch (err) {
      await this.stop();
      const name = (err as DOMException)?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError')
        throw new MicError('denied', 'No diste permiso para usar el micrófono. Actívalo en los ajustes del navegador y vuelve a intentarlo.');
      if (name === 'NotFoundError' || name === 'OverconstrainedError')
        throw new MicError('not-found', 'No encontramos ningún micrófono en este dispositivo.');
      if (name === 'NotReadableError')
        throw new MicError('busy', 'Otra aplicación está usando el micrófono. Ciérrala y vuelve a intentarlo.');
      throw new MicError('unknown', 'No pudimos encender el micrófono.');
    }
    // Si se llamó a stop() mientras el navegador pedía permiso, apagar el micrófono recién abierto.
    if (!this.ctx) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
      throw new MicError('unknown', 'Se canceló el micrófono.');
    }
    await this.ctx.resume();

    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 4096; // ≈ 85 ms a 48 kHz: suficiente para Mi2 (82 Hz)
    this.analyser.smoothingTimeConstant = 0;
    source.connect(this.analyser); // no se conecta a los altavoces

    // Modo acordes: un segundo análisis con más resolución de frecuencia.
    let spectrum: AnalyserNode | null = null;
    let spectrumData: Float32Array<ArrayBuffer> | null = null;
    if (options.chords) {
      spectrum = this.ctx.createAnalyser();
      spectrum.fftSize = 16384;
      spectrum.smoothingTimeConstant = 0.5;
      source.connect(spectrum);
      spectrumData = new Float32Array(spectrum.frequencyBinCount);
      this.spectrum = spectrum;
    }

    const minFrequency = options.minFrequency ?? 70;
    const maxFrequency = options.maxFrequency ?? 1100;
    const buffer = new Float32Array(this.analyser.fftSize);
    const sampleRate = this.ctx.sampleRate;
    this.smoother.reset();
    this.onsets.reset();

    const tick = () => {
      if (!this.analyser || !this.ctx) return;
      this.analyser.getFloatTimeDomainData(buffer);
      const level = rms(buffer);
      const recent = rms(buffer.subarray(buffer.length - ONSET_WINDOW));
      let raw: number | null = null;
      if (level > NOISE_GATE) {
        const result = detectPitchYin(buffer, sampleRate, { minFrequency, maxFrequency });
        if (result && result.clarity > 0.8) raw = result.frequency;
      }
      let chroma: number[] | null = null;
      if (spectrum && spectrumData && level > NOISE_GATE) {
        spectrum.getFloatFrequencyData(spectrumData);
        chroma = chromaFromSpectrum(spectrumData, sampleRate, spectrum.fftSize);
      }
      const time = this.ctx.currentTime;
      onReading({
        frequency: this.smoother.push(raw),
        raw,
        onset: this.onsets.push(recent, time),
        level: Math.min(1, level * 8),
        time,
        chroma,
      });
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  async stop(): Promise<void> {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.analyser?.disconnect();
    this.analyser = null;
    this.spectrum?.disconnect();
    this.spectrum = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.ctx && this.ctx.state !== 'closed') await this.ctx.close().catch(() => undefined);
    this.ctx = null;
  }
}
