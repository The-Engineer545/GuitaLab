import { useState, type FormEvent } from 'react';
import { FlameIcon, ShieldIcon } from '../components/Icons';
import { LESSONS } from '../lessons';
import { buildPath, totalStars } from '../lessons/path';
import { CHORD_EXERCISES } from '../chords';
import { getBest, loadSettings, saveSettings } from '../storage/progress';
import { SONGS, songProgressId } from '../songs';
import { getInstrument } from '../audio/instruments';
import { InstrumentSelect } from '../components/InstrumentSelect';
import {
  createProfile,
  deleteProfile,
  getActiveProfile,
  listProfiles,
  renameProfile,
  switchProfile,
} from '../storage/profiles';
import { getPracticeDays, getStreak, localDateKey, shiftDay } from '../storage/streak';

const WEEKDAYS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

function NameForm({ label, button, initial = '', onSubmit, onCancel }: {
  label: string;
  button: string;
  initial?: string;
  onSubmit: (name: string) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onSubmit(name);
  };
  return (
    <form className="name-form" onSubmit={submit}>
      <label>
        <span className="setting-label">{label}</span>
        <input type="text" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Por ejemplo: Ana" autoComplete="nickname" />
      </label>
      <div className="actions left">
        <button className="btn btn-primary" type="submit" disabled={!name.trim()}>
          {button}
        </button>
        {onCancel && (
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

export function ProfileScreen() {
  const [, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const [mode, setMode] = useState<'view' | 'rename' | 'new'>('view');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const profile = getActiveProfile();
  const others = listProfiles().filter((p) => p.id !== profile?.id);
  const streak = getStreak();
  const days = new Set(getPracticeDays());
  const today = localDateKey();
  const week = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6));

  const steps = buildPath(LESSONS, getBest);
  const lessonStars = totalStars(steps);
  const lessonsDone = steps.filter((s) => s.state === 'done').length;
  const songStars = SONGS.reduce((sum, s) => sum + (getBest(songProgressId(s.id))?.stars ?? 0), 0);
  const instrumentId = loadSettings().instrument;
  const chordStars = CHORD_EXERCISES.reduce((sum, e) => sum + (getBest(`acorde:${e.id}`)?.stars ?? 0), 0);

  return (
    <section className="profile">
      <div className="eyebrow">Tu cuenta</div>
      <h1 className="page-title">{profile ? `Hola, ${profile.name}` : 'Tu perfil'}</h1>

      {!profile && (
        <div className="card">
          <h2 className="card-title">Crea tu perfil</h2>
          <p className="muted">Ponle tu nombre para guardar tus estrellas y tu racha. Lo que ya practicaste como invitado pasará a tu perfil.</p>
          <NameForm
            label="Tu nombre"
            button="Crear perfil"
            onSubmit={(name) => {
              createProfile(name);
              refresh();
            }}
          />
        </div>
      )}

      <div className="card streak-card">
        <div className="streak-main">
          <span className={`streak-flame${streak.current > 0 ? ' lit' : ''}`}>
            <FlameIcon />
          </span>
          <div>
            <div className="streak-number">
              {streak.current} {streak.current === 1 ? 'día' : 'días'}
            </div>
            <div className="muted">de racha · tu mejor racha: {streak.best}</div>
          </div>
        </div>
        <div className="week" aria-label="Días practicados esta semana">
          {week.map((d) => {
            const dow = new Date(`${d}T12:00:00`).getDay();
            return (
              <div key={d} className={`week-day${days.has(d) ? ' done' : ''}${d === today ? ' today' : ''}`}>
                <span className="week-dot">{days.has(d) ? '✓' : ''}</span>
                <span className="week-label">{WEEKDAYS[dow]}</span>
              </div>
            );
          })}
        </div>
        <p className="streak-hint">
          {streak.practicedToday
            ? '¡Ya practicaste hoy! Vuelve mañana para seguir sumando.'
            : streak.current > 0
              ? 'Termina una lección, canción o ejercicio hoy para no perder tu racha.'
              : 'Termina una lección, canción o ejercicio para empezar tu racha.'}
        </p>
      </div>

      <div className="card">
        <h2 className="card-title">Tu instrumento</h2>
        <InstrumentSelect
          value={instrumentId}
          onChange={(id) => {
            saveSettings({ ...loadSettings(), instrument: id });
            refresh();
          }}
        />
        <p className="muted small instrument-tip">
          Cambia las cuerdas del afinador y de la tablatura. {getInstrument(instrumentId).tip}
        </p>
      </div>

      <div className="stat-grid">
        <div className="card stat">
          <strong>{lessonStars}</strong>
          <span className="muted">de {LESSONS.length * 3} estrellas en lecciones</span>
        </div>
        <div className="card stat">
          <strong>{lessonsDone}</strong>
          <span className="muted">de {LESSONS.length} lecciones completadas</span>
        </div>
        <div className="card stat">
          <strong>{chordStars}</strong>
          <span className="muted">de {CHORD_EXERCISES.length * 3} estrellas en acordes</span>
        </div>
        <div className="card stat">
          <strong>{songStars}</strong>
          <span className="muted">de {SONGS.length * 3} estrellas en canciones</span>
        </div>
      </div>

      {profile && (
        <div className="card">
          <h2 className="card-title">Perfiles en este dispositivo</h2>
          {mode === 'rename' ? (
            <NameForm
              label="Nuevo nombre"
              button="Guardar"
              initial={profile.name}
              onSubmit={(name) => {
                renameProfile(profile.id, name);
                setMode('view');
                refresh();
              }}
              onCancel={() => setMode('view')}
            />
          ) : mode === 'new' ? (
            <NameForm
              label="Nombre del perfil nuevo"
              button="Crear y usar"
              onSubmit={(name) => {
                createProfile(name);
                setMode('view');
                refresh();
              }}
              onCancel={() => setMode('view')}
            />
          ) : (
            <>
              {others.length > 0 && (
                <ul className="profile-list">
                  {others.map((p) => (
                    <li key={p.id}>
                      <span>{p.name}</span>
                      <button
                        className="btn btn-ghost btn-small"
                        onClick={() => {
                          switchProfile(p.id);
                          setConfirmDelete(false);
                          refresh();
                        }}
                      >
                        Usar este perfil
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="actions left">
                <button className="btn btn-ghost btn-small" onClick={() => setMode('rename')}>
                  Cambiar nombre
                </button>
                <button className="btn btn-ghost btn-small" onClick={() => setMode('new')}>
                  Crear otro perfil
                </button>
                {confirmDelete ? (
                  <button
                    className="btn btn-danger btn-small"
                    onClick={() => {
                      deleteProfile(profile.id);
                      setConfirmDelete(false);
                      refresh();
                    }}
                  >
                    Sí, borrar «{profile.name}» y su progreso
                  </button>
                ) : (
                  <button className="btn btn-ghost btn-small" onClick={() => setConfirmDelete(true)}>
                    Borrar este perfil
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <div className="privacy">
        <ShieldIcon />
        <span>
          Tus perfiles y tu progreso se guardan solo en este navegador, sin contraseñas ni servidores. Si borras los datos del navegador,
          se pierden.
        </span>
      </div>
    </section>
  );
}
