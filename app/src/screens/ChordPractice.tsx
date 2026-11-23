import { useEffect, useRef, useState } from 'react';
import { MicError, PitchTracker, type PitchReading } from '../audio/microphone';
import { bestMatch } from '../audio/chroma';
import { CHORDS, findChord, pitchClassesOf, type ChordExercise } from '../chords';
import { ChordDiagram } from '../components/ChordDiagram';
import { MicIcon } from '../components/Icons';
import { Stars } from '../components/Stars';
import { ChordChangeJudge, type ChordSlot } from '../game/chordJudge';
import { summarize, type Judgement, type Summary } from '../game/scoring';
import { getBest, loadSettings, saveResult, saveSettings, type PlayerSettings } from '../storage/progress';

type Phase = 'ready' | 'starting' | 'counting' | 'playing' | 'finished';

interface Session {
  judge: ChordChangeJudge;
  slots: ChordSlot[];
  songStart: number;
  beatDur: number;
  slotDur: number;
  endTime: number;
  latency: number;
  clickBus: GainNode;
}

const SPEEDS = [
  { value: 0.5, label: '50 %' },
  { value: 0.75, label: '75 %' },
  { value: 1, label: '100 %' },
];

const CHORD_OPTIONS = CHORDS.map((c) => ({ item: c, pcs: pitchClassesOf(c) }));

function scheduleClick(ctx: AudioContext, out: AudioNode, when: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = accent ? 2400 : 1800;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(0.5, when + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  osc.connect(gain).connect(out);
  osc.start(when);
  osc.stop(when + 0.06);
}

function message(stars: number): string {
  if (stars === 3) return '¡Cambios dominados!';
  if (stars === 2) return '¡Muy bien! Ya casi los tienes.';
  if (stars === 1) return 'Buen comienzo. Prueba más lento para cambiar a tiempo.';
  return 'Sigue practicando: baja la velocidad y mira el siguiente acorde con anticipación.';
}

export function ChordPractice({ exercise }: { exercise: ChordExercise }) {
  const [chordA, chordB] = exercise.chords.map((id) => findChord(id)!);
  const pair = [chordA, chordB];
  const storageKey = `acorde:${exercise.id}`;

  const trackerRef = useRef<PitchTracker | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const phaseRef = useRef<Phase>('ready');
  const shownRef = useRef({ slot: 0, beat: -1, countdown: null as number | null, heard: null as string | null });

  const [phase, setPhaseState] = useState<Phase>('ready');
  const [slot, setSlot] = useState(0);
  const [beat, setBeat] = useState(-1);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [judgements, setJudgements] = useState<(Judgement | null)[]>(() => Array(exercise.changes).fill(null));
  const [summary, setSummary] = useState<Summary | null>(null);
  const [best, setBest] = useState(() => getBest(storageKey));
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettingsState] = useState<PlayerSettings>(loadSettings);

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const updateSettings = (patch: Partial<PlayerSettings>) =>
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });

  const finish = () => {
    const s = sessionRef.current;
    if (!s) return;
    s.judge.finish();
    s.clickBus.disconnect();
    sessionRef.current = null;
    const result = summarize(s.judge.judgements);
    setJudgements([...s.judge.judgements]);
    setBest(saveResult(storageKey, result.stars, result.percent));
    setSummary(result);
    setCountdown(null);
    setBeat(-1);
    setPhase('finished');
  };

  const onReading = (r: PitchReading) => {
    const shown = shownRef.current;
    let label: string | null = null;
    if (r.chroma) {
      const m = bestMatch(r.chroma, CHORD_OPTIONS);
      if (m && m.score >= 0.7) label = m.item.short;
    }
    if (label !== shown.heard) {
      shown.heard = label;
      setHeard(label);
    }

    const s = sessionRef.current;
    if (!s) return;
    const songTime = r.time - s.songStart;
    const cd = songTime < 0 ? Math.ceil(-songTime / s.beatDur) : null;
    if (cd !== shown.countdown) {
      shown.countdown = cd;
      setCountdown(cd);
    }
    if (songTime >= 0) {
      if (phaseRef.current === 'counting') setPhase('playing');
      const sl = Math.min(Math.floor(songTime / s.slotDur), s.slots.length - 1);
      const bt = Math.floor((songTime - sl * s.slotDur) / s.beatDur);
      if (sl !== shown.slot) {
        shown.slot = sl;
        setSlot(sl);
      }
      if (bt !== shown.beat) {
        shown.beat = bt;
        setBeat(bt);
      }
    }
    const events = s.judge.update(songTime - s.latency, r.chroma, r.onset);
    if (events.length) setJudgements([...s.judge.judgements]);
    if (songTime > s.endTime) finish();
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
        await tracker.start((r) => handlerRef.current(r), { chords: true });
      } catch (err) {
        trackerRef.current = null;
        setError(err instanceof MicError ? err.message : 'No pudimos encender el micrófono.');
        setPhase('ready');
        return;
      }
    }
    const ctx = tracker.context;
    if (!ctx) return;

    const beatDur = 60 / (exercise.bpm * settings.speed);
    const slotDur = beatDur * exercise.beatsPerChord;
    const slots: ChordSlot[] = Array.from({ length: exercise.changes }, (_, i) => ({
      start: i * slotDur,
      end: (i + 1) * slotDur,
      targetPcs: pitchClassesOf(pair[i % 2]),
      otherPcs: pitchClassesOf(pair[(i + 1) % 2]),
    }));
    const countBeats = 4;
    const t0 = ctx.currentTime + 0.3;
    const songStart = t0 + countBeats * beatDur;
    const endTime = exercise.changes * slotDur + 0.3;

    const clickBus = ctx.createGain();
    clickBus.gain.value = 0.6;
    clickBus.connect(ctx.destination);
    const totalBeats = countBeats + (settings.metronome ? exercise.changes * exercise.beatsPerChord : 0);
    for (let i = 0; i < totalBeats; i++) {
      const accent = i < countBeats ? i === 0 : (i - countBeats) % exercise.beatsPerChord === 0;
      scheduleClick(ctx, clickBus, t0 + i * beatDur, accent);
    }

    sessionRef.current = {
      judge: new ChordChangeJudge(slots),
      slots,
      songStart,
      beatDur,
      slotDur,
      endTime,
      latency: settings.latencyMs / 1000,
      clickBus,
    };
    shownRef.current = { ...shownRef.current, slot: 0, beat: -1, countdown: null };
    setSlot(0);
    setBeat(-1);
    setJudgements(Array(exercise.changes).fill(null));
    setPhase('counting');
  };

  const stop = () => {
    sessionRef.current?.clickBus.disconnect();
    sessionRef.current = null;
    setCountdown(null);
    setBeat(-1);
    setSlot(0);
    setPhase('ready');
  };

  useEffect(
    () => () => {
      sessionRef.current?.clickBus.disconnect();
      sessionRef.current = null;
      void trackerRef.current?.stop();
    },
    [],
  );

  const current = pair[slot % 2];
  const next = pair[(slot + 1) % 2];
  const running = phase === 'counting' || phase === 'playing';
  const busy = running || phase === 'starting';

  return (
    <section className="player">
      <a href="#/acordes" className="back-link">
        ← Acordes
      </a>
      <div className="eyebrow">Cambio de acorde</div>
      <h1 className="page-title">{exercise.title}</h1>
      <p className="muted">{exercise.description}</p>

      <div className="card practice-stage">
        <div className="practice-now">
          <span className="practice-label">{running && slot === exercise.changes - 1 ? 'Último' : 'Ahora'}</span>
          <h2 className="practice-chord">
            {current.name} <span className="chord-short">{current.short}</span>
          </h2>
          <ChordDiagram chord={current} size={170} />
          <div className="beat-dots" aria-hidden="true">
            {Array.from({ length: exercise.beatsPerChord }, (_, i) => (
              <span key={i} className={i === beat && phase === 'playing' ? 'on' : ''} />
            ))}
          </div>
        </div>
        <div className="practice-next">
          <span className="practice-label">Después</span>
          <h3>
            {next.name} <span className="chord-short">{next.short}</span>
          </h3>
          <ChordDiagram chord={next} size={96} />
        </div>
        {countdown !== null && (
          <div className="practice-countdown" aria-live="assertive">
            {countdown}
          </div>
        )}
      </div>

      <div className="slot-row" aria-label="Resultado de cada cambio">
        {judgements.map((j, i) => (
          <span key={i} className={`slot-chip ${j ?? ''} ${running && i === slot ? 'active' : ''}`} title={pair[i % 2].short}>
            {pair[i % 2].short}
          </span>
        ))}
      </div>
      <p className="heard-line" aria-live="polite">
        {trackerRef.current ? (heard ? `Oigo: ${heard}` : 'Rasguea el acorde…') : ''}
      </p>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {phase === 'finished' && summary && (
        <div className="card result-card" role="status">
          <Stars count={summary.stars} size={40} />
          <div className="result-percent">{summary.percent} %</div>
          <p className="result-message">{message(summary.stars)}</p>
          <ul className="result-counts">
            <li>
              <b className="c-perfect">{summary.perfect}</b> a tiempo
            </li>
            <li>
              <b className="c-good">{summary.good}</b> tarde
            </li>
            <li>
              <b className="c-miss">{summary.miss}</b> falladas
            </li>
          </ul>
        </div>
      )}

      <div className="actions">
        {running ? (
          <button className="btn btn-ghost" onClick={stop}>
            Detener
          </button>
        ) : (
          <button className="btn btn-primary" onClick={start} disabled={phase === 'starting'}>
            <MicIcon />
            {phase === 'starting' ? 'Encendiendo micrófono…' : phase === 'finished' ? 'Repetir' : 'Empezar'}
          </button>
        )}
      </div>

      {!busy && (
        <div className="player-settings">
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
        </div>
      )}

      <div className="lesson-meta">
        <span>
          Tu mejor resultado: {best ? <Stars count={best.stars} size={18} /> : null} {best ? `${best.percent} %` : 'aún no lo practicas'}
        </span>
        <span className="muted small">
          Cambia al acorde nuevo en el primer tiempo (el clic más agudo) y rasguea. GuitaLab reconoce si suena el acorde, no qué cuerda
          exacta falló.
        </span>
      </div>
    </section>
  );
}
