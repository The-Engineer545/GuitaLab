import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MicError, PitchTracker, type PitchReading } from '../audio/microphone';
import { describeFrequency } from '../audio/notes';
import { MicIcon } from '../components/Icons';
import { Stars } from '../components/Stars';
import { LatencyCalibration } from '../components/LatencyCalibration';
import { InstrumentSelect } from '../components/InstrumentSelect';
import { getInstrument } from '../audio/instruments';
import { DIFFICULTY_NAMES, songProgressId } from '../songs';
import { drawTab, type TabFrame } from '../game/drawTab';
import { HitDetector } from '../game/hitDetector';
import { summarize, type Summary } from '../game/scoring';
import { LESSONS } from '../lessons';
import { buildPath } from '../lessons/path';
import { buildTimeline, type Lesson, type TimedNote } from '../lessons/schema';
import { getBest, loadSettings, saveResult, saveSettings, type PlayerSettings } from '../storage/progress';

type Phase = 'ready' | 'starting' | 'counting' | 'playing' | 'finished';

interface Game {
  timeline: TimedNote[];
  detector: HitDetector;
  /** Momento (reloj de audio) en que suena la primera nota. */
  lessonStart: number;
  /** Fin de la lección, en tiempo de canción. */
  endTime: number;
  beatDur: number;
  /** Compensación del micrófono en segundos. */
  latency: number;
  lastEvent: TabFrame['lastEvent'];
  clickBus: GainNode;
}

const SPEEDS = [
  { value: 0.5, label: '50 %' },
  { value: 0.75, label: '75 %' },
  { value: 1, label: '100 %' },
];

/** Un «clic» corto y agudo, fuera del rango de la guitarra para no confundir al detector. */
function scheduleClick(ctx: AudioContext, out: AudioNode, when: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = accent ? 2400 : 1800;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(0.5, when + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  osc.connect(gain).connect(out);
  osc.start(when);
  osc.stop(when + 0.06);
}

function resultMessage(stars: number, isSong: boolean): string {
  if (stars === 3) return isSong ? '¡Excelente! Canción dominada.' : '¡Excelente! Lección dominada.';
  if (stars === 2) return '¡Muy bien! Un poco más y la dominas.';
  if (stars === 1) return 'Buen comienzo. Prueba a una velocidad más lenta para afinar el ritmo.';
  return 'Sigue practicando: baja la velocidad y vuelve a intentarlo.';
}

/** Reproductor con tablatura. Sirve para lecciones (con ruta y bloqueo) y para canciones (siempre abiertas). */
export function LessonPlayer({ lesson, kind = 'leccion' }: { lesson: Lesson; kind?: 'leccion' | 'cancion' }) {
  const isSong = kind === 'cancion';
  const progressId = isSong ? songProgressId(lesson.id) : lesson.id;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackerRef = useRef<PitchTracker | null>(null);
  const gameRef = useRef<Game | null>(null);
  const phaseRef = useRef<Phase>('ready');
  const heardRef = useRef<string | null>(null);

  const [phase, setPhaseState] = useState<Phase>('ready');
  const [settings, setSettingsState] = useState<PlayerSettings>(loadSettings);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [best, setBest] = useState(() => getBest(progressId));
  const [error, setError] = useState<string | null>(null);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const inst = getInstrument(settings.instrument);
  const labelsRef = useRef<string[]>([]);
  labelsRef.current = inst.strings.map((s) => s.nameEs);

  const updateSettings = (patch: Partial<PlayerSettings>) => {
    // Otro instrumento usa otro rango de notas: el micrófono se vuelve a encender al empezar.
    if (patch.instrument && patch.instrument !== settings.instrument) {
      void trackerRef.current?.stop();
      trackerRef.current = null;
    }
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const previewTimeline = useMemo(() => buildTimeline(lesson, settings.speed, inst), [lesson, settings.speed, inst]);

  const paint = useCallback((frame: TabFrame) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const c = canvas.getContext('2d');
    if (!c) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawTab(c, w, h, { stringLabels: labelsRef.current, ...frame });
  }, []);

  const paintIdle = useCallback(() => {
    paint({
      timeline: previewTimeline,
      songTime: -0.6,
      judgements: previewTimeline.map(() => null),
      lastEvent: null,
      heard: heardRef.current,
      countdown: null,
    });
  }, [paint, previewTimeline]);
  const paintIdleRef = useRef(paintIdle);
  paintIdleRef.current = paintIdle;

  // Dibujo inicial, al cambiar la velocidad y al cambiar el tamaño de la pantalla.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!gameRef.current) paintIdle();
    document.fonts?.ready.then(() => !gameRef.current && paintIdleRef.current());
    const ro = new ResizeObserver(() => !gameRef.current && paintIdleRef.current());
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [paintIdle]);

  const finish = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    g.detector.finish();
    g.clickBus.disconnect();
    gameRef.current = null;
    const s = summarize(g.detector.judgements);
    setBest(saveResult(progressId, s.stars, s.percent));
    setSummary(s);
    setPhase('finished');
    paintIdleRef.current();
  }, [progressId, setPhase]);

  const onReading = (r: PitchReading) => {
    if (r.frequency) {
      const n = describeFrequency(r.frequency);
      heardRef.current = `${n.nameEs}${n.octave}`;
    } else heardRef.current = null;

    const g = gameRef.current;
    if (!g) {
      paintIdleRef.current();
      return;
    }
    const songTime = r.time - g.lessonStart;
    if (phaseRef.current === 'counting' && songTime >= 0) setPhase('playing');
    const events = g.detector.update(songTime - g.latency, r.raw, r.onset);
    if (events.length) g.lastEvent = { judgement: events[events.length - 1].judgement, at: songTime };
    paint({
      timeline: g.timeline,
      songTime,
      judgements: g.detector.judgements,
      lastEvent: g.lastEvent,
      heard: heardRef.current,
      countdown: songTime < 0 ? Math.ceil(-songTime / g.beatDur) : null,
    });
    if (songTime > g.endTime) finish();
  };
  const handlerRef = useRef(onReading);
  handlerRef.current = onReading;

  const start = async () => {
    setError(null);
    setSummary(null);
    let tracker = trackerRef.current;
    if (!tracker) {
      setPhase('starting');
      tracker = new PitchTracker();
      // Se guarda antes de start() para que salir de la pantalla también lo apague.
      trackerRef.current = tracker;
      try {
        await tracker.start((r) => handlerRef.current(r), { minFrequency: inst.minFrequency, maxFrequency: inst.maxFrequency });
      } catch (err) {
        trackerRef.current = null;
        setError(err instanceof MicError ? err.message : 'No pudimos encender el micrófono.');
        setPhase('ready');
        return;
      }
    }
    const ctx = tracker.context;
    if (!ctx) return;

    const timeline = buildTimeline(lesson, settings.speed, inst);
    const beatDur = 60 / (lesson.bpm * settings.speed);
    const countBeats = lesson.beatsPerBar ?? 4;
    const t0 = ctx.currentTime + 0.3;
    const lessonStart = t0 + countBeats * beatDur;
    const last = timeline[timeline.length - 1];
    const endTime = last.time + last.duration + 0.8;

    const clickBus = ctx.createGain();
    clickBus.gain.value = 0.6;
    clickBus.connect(ctx.destination);
    const totalBeats = countBeats + (settings.metronome ? Math.ceil(endTime / beatDur) : 0);
    for (let i = 0; i < totalBeats; i++) scheduleClick(ctx, clickBus, t0 + i * beatDur, i % countBeats === 0);

    gameRef.current = {
      timeline,
      detector: new HitDetector(timeline),
      lessonStart,
      endTime,
      beatDur,
      latency: settings.latencyMs / 1000,
      lastEvent: null,
      clickBus,
    };
    setPhase('counting');
  };

  const stopGame = () => {
    gameRef.current?.clickBus.disconnect();
    gameRef.current = null;
    setPhase('ready');
    paintIdleRef.current();
  };

  // Al salir de la lección: apagar metrónomo y micrófono.
  useEffect(
    () => () => {
      gameRef.current?.clickBus.disconnect();
      gameRef.current = null;
      void trackerRef.current?.stop();
    },
    [],
  );

  const busy = phase === 'counting' || phase === 'playing' || phase === 'starting';
  const idx = isSong ? -1 : LESSONS.findIndex((l) => l.id === lesson.id);
  const nextLesson = idx >= 0 ? LESSONS[idx + 1] : undefined;
  const step = buildPath(LESSONS, (id) => (id === lesson.id ? best : getBest(id)))[idx];
  const canGoNext = (best?.stars ?? 0) >= 1;

  if (step?.state === 'locked') {
    return (
      <section className="player">
        <a href="#/lecciones" className="back-link">
          ← Lecciones
        </a>
        <div className="card page-soon">
          <h1 className="page-title">{lesson.title}</h1>
          <p className="muted">
            Esta lección aún está bloqueada. Gana al menos 1 estrella en «{step.requires?.title}» para abrirla.
          </p>
          {step.requires && (
            <a className="btn btn-primary" href={`#/leccion/${step.requires.id}`}>
              Ir a «{step.requires.title}»
            </a>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="player">
      <a href={isSong ? '#/canciones' : '#/lecciones'} className="back-link">
        {isSong ? '← Canciones' : '← Lecciones'}
      </a>
      <div className="eyebrow">{isSong ? `Canción · ${DIFFICULTY_NAMES[lesson.level] ?? ''}` : `Nivel ${lesson.level}`}</div>
      <h1 className="page-title">{lesson.title}</h1>
      <p className="muted">{lesson.description}</p>

      <div className="card tab-card">
        <canvas ref={canvasRef} className="tab-canvas" role="img" aria-label="Tablatura de la lección: las notas avanzan hacia la línea turquesa" />
      </div>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {phase === 'finished' && summary && (
        <div className="card result-card" role="status">
          <Stars count={summary.stars} size={40} />
          <div className="result-percent">{summary.percent} %</div>
          <p className="result-message">{resultMessage(summary.stars, isSong)}</p>
          {summary.stars >= 1 && nextLesson && <p className="muted small">¡Abriste «{nextLesson.title}»!</p>}
          <ul className="result-counts">
            <li>
              <b className="c-perfect">{summary.perfect}</b> perfectas
            </li>
            <li>
              <b className="c-good">{summary.good}</b> bien
            </li>
            <li>
              <b className="c-miss">{summary.miss}</b> falladas
            </li>
          </ul>
        </div>
      )}

      <div className="actions">
        {phase === 'counting' || phase === 'playing' ? (
          <button className="btn btn-ghost" onClick={stopGame}>
            Detener
          </button>
        ) : (
          <button className="btn btn-primary" onClick={start} disabled={phase === 'starting'}>
            <MicIcon />
            {phase === 'starting' ? 'Encendiendo micrófono…' : phase === 'finished' ? 'Repetir' : 'Empezar'}
          </button>
        )}
        {phase === 'finished' && nextLesson && canGoNext && (
          <a className="btn btn-ghost" href={`#/leccion/${nextLesson.id}`}>
            Siguiente lección
          </a>
        )}
      </div>

      {!busy && (
        <div className="player-settings">
          <InstrumentSelect value={settings.instrument} onChange={(id) => updateSettings({ instrument: id })} />
          <div className="setting">
            <span className="setting-label">Velocidad</span>
            <div className="segmented" role="group" aria-label="Velocidad">
              {SPEEDS.map((s) => (
                <button
                  key={s.value}
                  className={settings.speed === s.value ? 'selected' : ''}
                  aria-pressed={settings.speed === s.value}
                  onClick={() => updateSettings({ speed: s.value })}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="setting">
            <span className="setting-label">Metrónomo</span>
            <div className="segmented" role="group" aria-label="Metrónomo">
              <button className={settings.metronome ? 'selected' : ''} aria-pressed={settings.metronome} onClick={() => updateSettings({ metronome: true })}>
                Sí
              </button>
              <button className={!settings.metronome ? 'selected' : ''} aria-pressed={!settings.metronome} onClick={() => updateSettings({ metronome: false })}>
                Solo la cuenta
              </button>
            </div>
          </div>
          <details className="setting-advanced">
            <summary>Ajuste del retraso del micrófono</summary>
            <p className="muted small">Si GuitaLab marca tus notas como tardías aunque las toques a tiempo, sube este valor.</p>
            <label className="range-row">
              <input
                type="range"
                min={0}
                max={250}
                step={10}
                value={settings.latencyMs}
                onChange={(e) => updateSettings({ latencyMs: Number(e.target.value) })}
              />
              <span>{settings.latencyMs} ms</span>
            </label>
            <LatencyCalibration onResult={(ms) => updateSettings({ latencyMs: ms })} />
          </details>
        </div>
      )}

      <div className="lesson-meta">
        <span>
          Tu mejor resultado: {best ? <Stars count={best.stars} size={18} /> : null} {best ? `${best.percent} %` : 'aún no la tocas'}
        </span>
        <span className="muted small">Fuente: {lesson.credit}</span>
        <span className="muted small">Consejo: con audífonos, el metrónomo no se mezcla con lo que escucha el micrófono.</span>
      </div>
    </section>
  );
}
