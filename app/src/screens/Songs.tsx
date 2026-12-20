import { DIFFICULTY_NAMES, SONGS, songProgressId } from '../songs';
import { getBest } from '../storage/progress';
import { Stars } from '../components/Stars';

export function Songs() {
  const levels = [...new Set(SONGS.map((s) => s.level))];
  const earned = SONGS.reduce((sum, s) => sum + (getBest(songProgressId(s.id))?.stars ?? 0), 0);

  return (
    <section>
      <div className="eyebrow">Repertorio</div>
      <h1 className="page-title">Canciones</h1>
      <p className="muted">
        Melodías conocidas para tocar a tu ritmo. Funcionan igual que las lecciones: toca cada nota cuando cruce la línea turquesa y
        gana hasta 3 estrellas. Todas están abiertas desde el principio.
      </p>

      <div className="path-summary card">
        <div>
          <strong>{earned}</strong> <span className="muted">de {SONGS.length * 3} estrellas</span>
        </div>
        <div>
          <strong>{SONGS.length}</strong> <span className="muted">canciones</span>
        </div>
      </div>

      {levels.map((level) => (
        <div key={level} className="level-group">
          <h2 className="level-title">
            <span className="level-badge">{DIFFICULTY_NAMES[level] ?? `Nivel ${level}`}</span>
          </h2>
          <div className="lesson-list">
            {SONGS.filter((s) => s.level === level).map((song) => {
              const best = getBest(songProgressId(song.id));
              return (
                <a key={song.id} className="card lesson-card" href={`#/cancion/${song.id}`}>
                  <div className="lesson-card-main">
                    <h3>{song.title}</h3>
                    <p className="muted">{song.description}</p>
                    <span className="muted small song-meta">{song.credit}</span>
                  </div>
                  <div className="lesson-card-side">
                    <Stars count={best?.stars ?? 0} />
                    <span className="lesson-best">{best ? `${best.percent} %` : 'Sin jugar'}</span>
                    <span className={`btn btn-small ${best ? 'btn-ghost' : 'btn-primary'}`}>{best ? 'Repetir' : 'Tocar'}</span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      ))}

      <p className="muted small">Solo incluimos melodías de dominio público (tradicionales o de autores con más de un siglo).</p>
    </section>
  );
}
