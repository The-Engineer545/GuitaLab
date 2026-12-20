import { useEffect, useState, type ReactNode } from 'react';
import { Logo } from './components/Logo';
import { ChordIcon, HomeIcon, MusicIcon, PathIcon, TunerIcon, UserIcon } from './components/Icons';
import { Home } from './screens/Home';
import { Tuner } from './screens/Tuner';
import { Lessons } from './screens/Lessons';
import { LessonPlayer } from './screens/LessonPlayer';
import { findLesson } from './lessons';
import { Chords } from './screens/Chords';
import { ChordPractice } from './screens/ChordPractice';
import { findExercise } from './chords';
import { ProfileScreen } from './screens/Profile';
import { Songs } from './screens/Songs';
import { findSong } from './songs';
import { ChordGate } from './components/ChordGate';

/** Rutas con almohadilla (#/afinador) para que funcione como sitio estático. */
function useHashRoute(): string {
  const read = () => window.location.hash.replace(/^#/, '') || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

interface NavEntry {
  href: string;
  label: string;
  icon: ReactNode;
  soon?: boolean;
}

const NAV: NavEntry[] = [
  { href: '/', label: 'Inicio', icon: <HomeIcon /> },
  { href: '/afinador', label: 'Afinador', icon: <TunerIcon /> },
  { href: '/lecciones', label: 'Lecciones', icon: <PathIcon /> },
  { href: '/canciones', label: 'Canciones', icon: <MusicIcon /> },
  { href: '/acordes', label: 'Acordes', icon: <ChordIcon /> },
  { href: '/perfil', label: 'Perfil', icon: <UserIcon /> },
];

export function App() {
  const route = useHashRoute();

  let page: ReactNode;
  const lessonMatch = route.match(/^\/leccion\/([a-z0-9-]+)$/);
  const lesson = lessonMatch ? findLesson(lessonMatch[1]) : undefined;
  const exMatch = route.match(/^\/acordes\/practica\/([a-z0-9-]+)$/);
  const exercise = exMatch ? findExercise(exMatch[1]) : undefined;
  const songMatch = route.match(/^\/cancion\/([a-z0-9-]+)$/);
  const song = songMatch ? findSong(songMatch[1]) : undefined;
  if (lesson) page = <LessonPlayer key={lesson.id} lesson={lesson} />;
  else if (song) page = <LessonPlayer key={`cancion-${song.id}`} lesson={song} kind="cancion" />;
  else if (route === '/canciones' || songMatch) page = <Songs />;
  else if (exercise)
    page = (
      <ChordGate>
        <ChordPractice key={exercise.id} exercise={exercise} />
      </ChordGate>
    );
  else if (route.startsWith('/acordes'))
    page = (
      <ChordGate>
        <Chords />
      </ChordGate>
    );
  else if (route === '/afinador') page = <Tuner />;
  else if (route === '/perfil') page = <ProfileScreen />;
  else if (route === '/lecciones' || lessonMatch) page = <Lessons />;
  else page = <Home />;

  const isActive = (href: string) =>
    route === href || (href === '/lecciones' && route.startsWith('/leccion/')) || (href === '/acordes' && route.startsWith('/acordes')) ||
    (href === '/canciones' && route.startsWith('/cancion/'));

  return (
    <div className="shell">
      <header className="masthead">
      <div className="topbar">
        <a className="brand" href="#/">
          <Logo />
          GuitaLab
        </a>
      </div>
      <nav className="nav" aria-label="Navegación principal">
        <a className="brand" href="#/">
          <Logo />
          GuitaLab
        </a>
        {NAV.map((item) => (
          <a
            key={item.href}
            href={`#${item.href}`}
            className={`nav-item${isActive(item.href) ? ' active' : ''}${item.soon ? ' disabled' : ''}`}
            aria-current={isActive(item.href) ? 'page' : undefined}
            aria-disabled={item.soon || undefined}
            tabIndex={item.soon ? -1 : undefined}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.soon && <span className="soon">Pronto</span>}
          </a>
        ))}
      </nav>
      </header>
      <div className="main">
        <main>{page}</main>
        <footer className="footer">GuitaLab · Aprende guitarra a tu ritmo. Tu audio nunca sale de tu dispositivo.</footer>
      </div>
    </div>
  );
}
