import { useEffect, useRef, useState } from 'react';
import { MicError, PitchTracker } from '../audio/microphone';
import { computeLatency, MIN_MATCHES } from '../game/calibration';

const CLICKS = 8;
const BPM = 80;

type State = 'idle' | 'running' | 'done' | 'failed';

/**
 * Calibración guiada: suenan 8 clics y tú pulsas una cuerda al aire con cada uno.
 * GuitaLab mide cuánto tarda el micrófono en «oír» tu pulsación.
 */
export function LatencyCalibration({ onResult }: { onResult: (latencyMs: number) => void }) {
  const [state, setState] = useState<State>('idle');
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState('');
  const trackerRef = useRef<PitchTracker | null>(null);

  useEffect(() => () => void trackerRef.current?.stop(), []);

  const run = async () => {
    setMessage('');
    setCount(0);
    setState('running');
    const tracker = new PitchTracker();
    trackerRef.current = tracker;
    const onsets: number[] = [];
    let pending: number | null = null;
    let clicks: number[] = [];
    let endAt = Infinity;

    const finish = () => {
      void tracker.stop();
      trackerRef.current = null;
      const result = computeLatency(clicks, onsets);
      if (result) {
        onResult(result.latencyMs);
        setMessage(`Listo: ${result.latencyMs} ms (${result.matched} de ${CLICKS} pulsaciones).`);
        setState('done');
      } else {
        setMessage(`No oímos suficientes pulsaciones (hacen falta ${MIN_MATCHES}). Pulsa una cuerda al aire con fuerza en cada clic.`);
        setState('failed');
      }
    };

    try {
      await tracker.start((r) => {
        // Una pulsación cuenta si poco después se oye un tono de guitarra
        // (así no confundimos el propio clic con tu cuerda).
        if (r.onset) pending = r.time;
        if (pending !== null) {
          if (r.raw !== null) {
            onsets.push(pending);
            setCount(onsets.length);
            pending = null;
          } else if (r.time - pending > 0.15) pending = null;
        }
        if (r.time > endAt) {
          endAt = Infinity;
          finish();
        }
      });
    } catch (err) {
      trackerRef.current = null;
      setMessage(err instanceof MicError ? err.message : 'No pudimos encender el micrófono.');
      setState('failed');
      return;
    }

    const ctx = tracker.context;
    if (!ctx) return;
    const beat = 60 / BPM;
    const t0 = ctx.currentTime + 1;
    clicks = Array.from({ length: CLICKS }, (_, i) => t0 + i * beat);
    for (const when of clicks) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 1800;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.5, when + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(when);
      osc.stop(when + 0.06);
    }
    endAt = clicks[clicks.length - 1] + 0.8;
  };

  return (
    <div className="calibration">
      <p className="muted small">
        Calibración automática: suenan {CLICKS} clics; pulsa una cuerda al aire justo con cada uno. Mejor sin audífonos Bluetooth.
      </p>
      <button className="btn btn-ghost btn-small" onClick={run} disabled={state === 'running'}>
        {state === 'running' ? `Escuchando… ${count} de ${CLICKS}` : 'Calibrar con mi guitarra'}
      </button>
      {message && (
        <p className={`small ${state === 'done' ? 'calib-ok' : 'calib-fail'}`} role="status">
          {message}
        </p>
      )}
    </div>
  );
}
