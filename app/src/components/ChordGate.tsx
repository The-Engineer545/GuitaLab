import { useState, type ReactNode } from 'react';
import { getInstrument } from '../audio/instruments';
import { loadSettings, saveSettings } from '../storage/progress';
import { InstrumentSelect } from './InstrumentSelect';

/**
 * Muestra la sección de acordes solo si el instrumento elegido toca acordes.
 * Con el bajo, explica por qué y deja cambiar de instrumento ahí mismo.
 */
export function ChordGate({ children }: { children: ReactNode }) {
  const [instrumentId, setInstrumentId] = useState(() => loadSettings().instrument);
  const inst = getInstrument(instrumentId);
  if (inst.chords) return <>{children}</>;
  return (
    <section>
      <div className="eyebrow">Biblioteca</div>
      <h1 className="page-title">Acordes</h1>
      <div className="card">
        <p className="muted">
          Los acordes de esta sección son para guitarra. En el {inst.name.toLowerCase()} se suelen tocar notas sueltas: prueba las
          lecciones y las canciones, que se adaptan a sus 4 cuerdas.
        </p>
        <InstrumentSelect
          value={instrumentId}
          onChange={(id) => {
            saveSettings({ ...loadSettings(), instrument: id });
            setInstrumentId(id);
          }}
        />
        <div className="actions left">
          <a className="btn btn-ghost" href="#/canciones">
            Ver canciones
          </a>
        </div>
      </div>
    </section>
  );
}
