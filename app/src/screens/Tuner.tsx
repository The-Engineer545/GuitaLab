import { useCallback, useEffect, useRef, useState } from 'react';
import { MicError, PitchTracker, type PitchReading } from '../audio/microphone';
import { GUITAR_STRINGS, centsBetween, closestString, describeFrequency, type GuitarString } from '../audio/notes';
import { MicIcon, ShieldIcon } from '../components/Icons';

type Status = 'idle' | 'starting' | 'listening' | 'error';

const EMPTY_READING: PitchReading = { frequency: null, raw: null, onset: false, level: 0, time: 0, chroma: null };
type Mode = 'auto' | number;

/** Margen para considerar afinada una cuerda, en cents. */
const IN_TUNE_CENTS = 5;
/** Cuadros seguidos afinada para marcarla con ✓ (≈ medio segundo). */
const TUNED_FRAMES = 30;

const CX = 150;
const CY = 160;
const R = 120;

function polar(deg: number, r = R) {
  const a = (deg * Math.PI) / 180;
  return { x: CX + r * Math.sin(a), y: CY - r * Math.cos(a) };
}

function arc(fromDeg: number, toDeg: number, r = R) {
  const a = polar(fromDeg, r);
  const b = polar(toDeg, r);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 0 1 ${b.x} ${b.y}`;
}

function Gauge({ cents, active, inTune }: { cents: number | null; active: boolean; inTune: boolean }) {
  const shown = cents === null ? 0 : Math.max(-50, Math.min(50, cents));
  const deg = shown * 1.2;
  const ticks = [];
  for (let c = -50; c <= 50; c += 10) {
    const big = c % 50 === 0 || c === 0;
    const p1 = polar(c * 1.2, R + 6);
    const p2 = polar(c * 1.2, R + (big ? 20 : 14));
    ticks.push(
      <line key={c} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={c === 0 ? '#2ec4b6' : '#8a5a33'} strokeWidth={big ? 3 : 2} strokeLinecap="round" />,
    );
  }
  const lbl = (c: number, text: string) => {
    const p = polar(c * 1.2, R);
    return (
      <text x={p.x} y={p.y + 32} textAnchor="middle" fill="#c4ad94" fontSize="13" fontWeight="800">
        {text}
      </text>
    );
  };
  return (
    <svg className="gauge" viewBox="0 0 300 180" role="img" aria-label={cents === null ? 'Sin nota' : `${Math.round(cents)} cents`}>
      <path d={arc(-60, 60)} stroke="#2f2219" strokeWidth="18" fill="none" strokeLinecap="round" />
      <path d={arc(-IN_TUNE_CENTS * 1.2, IN_TUNE_CENTS * 1.2)} stroke="#2ec4b6" strokeWidth="18" fill="none" opacity={inTune ? 1 : 0.45} />
      {ticks}
      {lbl(-50, 'Grave')}
      {lbl(50, 'Aguda')}
      <g
        className="needle"
        style={{ transform: `rotate(${deg}deg)`, transformBox: 'view-box', opacity: active ? 1 : 0.25 }}
      >
        <line x1={CX} y1={CY} x2={CX} y2={CY - R + 4} stroke={inTune ? '#2ec4b6' : '#ffc062'} strokeWidth="5" strokeLinecap="round" />
      </g>
      <circle cx={CX} cy={CY} r="10" fill={inTune ? '#2ec4b6' : '#f2a93b'} />
    </svg>
  );
}

function hintFor(cents: number, target: GuitarString, manual: boolean): string {
  if (manual && Math.abs(cents) > 400) return `Eso no suena a la cuerda ${target.number}. ¿Tocas la correcta?`;
  if (Math.abs(cents) <= IN_TUNE_CENTS) return '¡Afinada!';
  if (cents < -50) return 'Muy grave: tensa la cuerda';
  if (cents < 0) return 'Un poco grave: tensa la cuerda poco a poco';
  if (cents > 50) return 'Muy aguda: afloja la cuerda';
  return 'Un poco aguda: afloja la cuerda poco a poco';
}

export function Tuner() {
  const trackerRef = useRef<PitchTracker | null>(null);
  const tunedCounter = useRef<{ string: number; frames: number }>({ string: 0, frames: 0 });
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<PitchReading>(EMPTY_READING);
  const [mode, setMode] = useState<Mode>('auto');
  const [tuned, setTuned] = useState<Set<number>>(new Set());

  const stop = useCallback(async () => {
    await trackerRef.current?.stop();
    trackerRef.current = null;
    setReading(EMPTY_READING);
    setStatus('idle');
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setStatus('starting');
    const tracker = new PitchTracker();
    trackerRef.current = tracker;
    try {
      await tracker.start(setReading);
      setStatus('listening');
    } catch (err) {
      trackerRef.current = null;
      setError(err instanceof MicError ? err.message : 'No pudimos encender el micrófono.');
      setStatus('error');
    }
  }, []);

  // Apagar el micrófono al salir de la pantalla.
  useEffect(() => () => void trackerRef.current?.stop(), []);

  const freq = reading.frequency;
  const manual = mode !== 'auto';
  const target = freq === null ? null : manual ? GUITAR_STRINGS.find((s) => s.number === mode)! : closestString(freq);
  const cents = freq !== null && target ? centsBetween(freq, target.frequency) : null;
  const inTune = cents !== null && Math.abs(cents) <= IN_TUNE_CENTS;
  const note = freq !== null ? describeFrequency(freq) : null;

  // Marca una cuerda como afinada si se mantiene en el centro un momento.
  useEffect(() => {
    if (!target || !inTune) {
      tunedCounter.current.frames = 0;
      return;
    }
    const c = tunedCounter.current;
    if (c.string !== target.number) {
      c.string = target.number;
      c.frames = 0;
    }
    c.frames++;
    if (c.frames === TUNED_FRAMES) setTuned((prev) => new Set(prev).add(target.number));
  }, [reading, target, inTune]);

  const listening = status === 'listening';

  return (
    <section className="tuner">
      <div className="tuner-head">
        <div className="eyebrow">Afinación estándar · Mi La Re Sol Si Mi</div>
        <h1>Afinador</h1>
        <p className="muted">Toca una cuerda al aire (sin pisar ningún traste) y gira su clavija hasta que la aguja quede en el centro turquesa.</p>
      </div>

      <div className="card gauge-card">
        <Gauge cents={cents} active={listening && freq !== null} inTune={inTune} />
        <div className="note-readout" aria-live="polite">
          {note && listening ? (
            <>
              <span className={`note-name${inTune ? ' in-tune' : ''}`}>
                {note.nameEs}
                <sub style={{ fontSize: '0.4em' }}>{note.octave}</sub>
              </span>
              <span className="note-meta">
                {target && `Cuerda ${target.number}`}
                <br />
                {cents !== null && `${cents > 0 ? '+' : ''}${Math.round(cents)} cents`}
              </span>
            </>
          ) : (
            <span className="note-meta">{listening ? 'Escuchando… toca una cuerda' : 'Activa el micrófono para empezar'}</span>
          )}
        </div>
        <p className={`hint ${inTune ? 'in-tune' : 'off'}`}>
          {listening && cents !== null && target ? hintFor(cents, target, manual) : ''}
        </p>
        {listening && (
          <div className="level" aria-hidden="true">
            <span style={{ width: `${Math.round(reading.level * 100)}%` }} />
          </div>
        )}
      </div>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <div className="actions">
        {listening ? (
          <button className="btn btn-ghost" onClick={stop}>
            Detener micrófono
          </button>
        ) : (
          <button className="btn btn-primary" onClick={start} disabled={status === 'starting'}>
            <MicIcon />
            {status === 'starting' ? 'Encendiendo…' : status === 'error' ? 'Intentar de nuevo' : 'Activar micrófono'}
          </button>
        )}
      </div>

      <div>
        <h2 style={{ fontSize: '1.15rem' }}>¿Qué cuerda afinas?</h2>
        <div className="strings" role="group" aria-label="Elegir cuerda">
          <button className={`string-btn${mode === 'auto' ? ' selected' : ''}`} onClick={() => setMode('auto')} aria-pressed={mode === 'auto'}>
            Auto
            <small>la detecta</small>
          </button>
          {GUITAR_STRINGS.map((s) => {
            const isDetected = listening && target?.number === s.number && freq !== null;
            return (
              <button
                key={s.number}
                className={`string-btn${mode === s.number ? ' selected' : ''}${isDetected ? ' detected' : ''}${tuned.has(s.number) ? ' tuned' : ''}`}
                onClick={() => setMode(s.number)}
                aria-pressed={mode === s.number}
              >
                {s.nameEs}
                <small>
                  {s.number}ª · {s.label}
                </small>
              </button>
            );
          })}
        </div>
      </div>

      <div className="privacy">
        <ShieldIcon />
        <span>El sonido se analiza solo en este dispositivo, mientras el micrófono está activo. Nunca se graba ni se envía.</span>
      </div>
    </section>
  );
}
