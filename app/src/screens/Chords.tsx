import { CHORDS, CHORD_EXERCISES, findChord } from '../chords';
import { ChordDiagram } from '../components/ChordDiagram';
import { Stars } from '../components/Stars';
import { getBest } from '../storage/progress';

const FINGER_NAMES = ['', 'índice', 'medio', 'anular', 'meñique'];

export function Chords() {
  return (
    <section>
      <div className="eyebrow">Biblioteca</div>
      <h1 className="page-title">Acordes</h1>
      <p className="muted">
        Los números en los círculos son los dedos de tu mano izquierda: 1 índice, 2 medio, 3 anular. «○» es una cuerda al aire y «×»
        una cuerda que no se toca.
      </p>

      <h2 className="section-title">Ejercicios de cambio de acorde</h2>
      <p className="muted">Rasguea cada acorde cuando aparezca. GuitaLab escucha si suena el acorde correcto y si cambiaste a tiempo.</p>
      <div className="lesson-list">
        {CHORD_EXERCISES.map((ex) => {
          const best = getBest(`acorde:${ex.id}`);
          const [a, b] = ex.chords.map((id) => findChord(id)!);
          return (
            <a key={ex.id} className="card lesson-card" href={`#/acordes/practica/${ex.id}`}>
              <div className="lesson-card-main">
                <h3>
                  {a.short} ↔ {b.short} · {ex.title}
                </h3>
                <p className="muted">{ex.description}</p>
              </div>
              <div className="lesson-card-side">
                <Stars count={best?.stars ?? 0} />
                <span className="lesson-best">{best ? `${best.percent} %` : 'Sin jugar'}</span>
                <span className="btn btn-primary btn-small">Practicar</span>
              </div>
            </a>
          );
        })}
      </div>

      <h2 className="section-title">Todos los acordes</h2>
      <div className="chord-grid">
        {CHORDS.map((c) => (
          <article key={c.id} className="card chord-card">
            <h3>
              {c.name} <span className="chord-short">{c.short}</span>
            </h3>
            <ChordDiagram chord={c} />
            <ul className="chord-fingers">
              {c.frets.map((f, i) =>
                f > 0 ? (
                  <li key={i}>
                    Dedo {c.fingers[i]} ({FINGER_NAMES[c.fingers[i]]}): cuerda {6 - i}, traste {f}
                  </li>
                ) : null,
              )}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
