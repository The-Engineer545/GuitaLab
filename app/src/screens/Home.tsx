import { ChordIcon, FlameIcon, MusicIcon, PathIcon, ShieldIcon, TunerIcon } from '../components/Icons';
import { getActiveProfile } from '../storage/profiles';
import { getStreak } from '../storage/streak';

export function Home() {
  const profile = getActiveProfile();
  const streak = getStreak();
  return (
    <section>
      <div className="hero">
        <a className="home-streak" href="#/perfil">
          <FlameIcon />
          {profile ? `${profile.name} · ` : ''}
          {streak.current} {streak.current === 1 ? 'día' : 'días'} de racha
        </a>
        <div className="eyebrow">Guitarra y bajo desde cero</div>
        <h1>Toca tu guitarra de verdad. GuitaLab te escucha.</h1>
        <p>Empieza afinando: toca una cuerda y te diremos si está grave, aguda o perfecta.</p>
        <a className="btn btn-primary" href="#/afinador">
          Afinar mi guitarra
        </a>
      </div>

      <div className="grid">
        <article className="card feature-card">
          <div className="icon-bubble">
            <TunerIcon />
          </div>
          <h2>Afinador</h2>
          <p className="muted">Para guitarra acústica o eléctrica, de 6, 7 o 12 cuerdas, y bajo de 4. Elige tu instrumento y afina cuerda por cuerda.</p>
          <a className="btn btn-ghost" href="#/afinador">
            Abrir afinador
          </a>
        </article>

        <article className="card feature-card">
          <div className="icon-bubble">
            <PathIcon />
          </div>
          <h2>Lecciones</h2>
          <p className="muted">Ejercicios y melodías con tablatura. GuitaLab escucha cada nota y te da de 1 a 3 estrellas.</p>
          <a className="btn btn-ghost" href="#/lecciones">
            Ver lecciones
          </a>
        </article>

        <article className="card feature-card">
          <div className="icon-bubble">
            <MusicIcon />
          </div>
          <h2>Canciones</h2>
          <p className="muted">Melodías conocidas de dominio público, de fáciles a difíciles. Todas abiertas desde el principio.</p>
          <a className="btn btn-ghost" href="#/canciones">
            Ver canciones
          </a>
        </article>

        <article className="card feature-card">
          <div className="icon-bubble">
            <ChordIcon />
          </div>
          <h2>Acordes</h2>
          <p className="muted">Ocho acordes básicos con diagramas y ejercicios para cambiar de uno a otro a tiempo.</p>
          <a className="btn btn-ghost" href="#/acordes">
            Ver acordes
          </a>
        </article>

        <div className="privacy wide">
          <ShieldIcon />
          <span>
            El sonido de tu guitarra se analiza solo en este dispositivo. GuitaLab nunca graba ni envía tu audio.
          </span>
        </div>
      </div>
    </section>
  );
}
