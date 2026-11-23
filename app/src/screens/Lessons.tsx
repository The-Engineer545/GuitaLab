import { LESSONS, LEVEL_NAMES } from '../lessons';
import { buildPath, totalStars, type PathStep } from '../lessons/path';
import { getBest } from '../storage/progress';
import { Stars } from '../components/Stars';

function StepMarker({ step, number }: { step: PathStep; number: number }) {
  if (step.state === 'done')
    return (
      <span className="path-node done" aria-label="Completada">
        ✓
      </span>
    );
  if (step.state === 'locked')
    return (
      <span className="path-node locked" aria-label="Bloqueada">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      </span>
    );
  return <span className="path-node current">{number}</span>;
}

export function Lessons() {
  const steps = buildPath(LESSONS, getBest);
  const levels = [...new Set(LESSONS.map((l) => l.level))];
  const earned = totalStars(steps);
  const done = steps.filter((s) => s.state === 'done').length;

  return (
    <section>
      <div className="eyebrow">Tu ruta de aprendizaje</div>
      <h1 className="page-title">Lecciones</h1>
      <p className="muted">
        Las notas avanzan hacia la línea turquesa. Tócalas en tu guitarra justo cuando la crucen: el número es el traste que debes
        pisar (0 = cuerda al aire). Gana al menos 1 estrella para abrir la siguiente lección.
      </p>

      <div className="path-summary card">
        <div>
          <strong>{earned}</strong> <span className="muted">de {steps.length * 3} estrellas</span>
        </div>
        <div>
          <strong>{done}</strong> <span className="muted">de {steps.length} lecciones completadas</span>
        </div>
      </div>

      {levels.map((level) => (
        <div key={level} className="level-group">
          <h2 className="level-title">
            <span className="level-badge">Nivel {level}</span>
            {LEVEL_NAMES[level] ?? ''}
          </h2>
          <ol className="path">
            {steps
              .filter((s) => s.lesson.level === level)
              .map((step) => {
                const number = steps.indexOf(step) + 1;
                const l = step.lesson;
                const body = (
                  <>
                    <div className="lesson-card-main">
                      <h3>{l.title}</h3>
                      <p className="muted">
                        {step.state === 'locked' && step.requires
                          ? `Gana 1 estrella en «${step.requires.title}» para abrirla.`
                          : l.description}
                      </p>
                    </div>
                    <div className="lesson-card-side">
                      <Stars count={step.stars} />
                      <span className="lesson-best">
                        {step.percent !== null ? `${step.percent} %` : step.state === 'locked' ? 'Bloqueada' : 'Sin jugar'}
                      </span>
                      {step.state !== 'locked' && (
                        <span className={`btn btn-small ${step.state === 'current' ? 'btn-primary' : 'btn-ghost'}`}>
                          {step.state === 'current' ? 'Tocar' : 'Repetir'}
                        </span>
                      )}
                    </div>
                  </>
                );
                return (
                  <li key={l.id} className={`path-step ${step.state}`}>
                    <StepMarker step={step} number={number} />
                    {step.state === 'locked' ? (
                      <div className="card lesson-card locked" aria-disabled="true">
                        {body}
                      </div>
                    ) : (
                      <a className="card lesson-card" href={`#/leccion/${l.id}`}>
                        {body}
                      </a>
                    )}
                  </li>
                );
              })}
          </ol>
        </div>
      ))}
    </section>
  );
}
