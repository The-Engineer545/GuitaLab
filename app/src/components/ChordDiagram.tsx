import type { Chord } from '../chords';

/**
 * Diagrama de acorde: cuerdas verticales (6ª a la izquierda), trastes horizontales,
 * círculos con el número de dedo, «×» = no tocar esa cuerda, «○» = al aire.
 */
export function ChordDiagram({ chord, size = 140 }: { chord: Chord; size?: number }) {
  const left = 22;
  const gap = 16;
  const top = 34;
  const fretGap = 24;
  const frets = 4;
  const xFor = (i: number) => left + i * gap;
  const bottom = top + frets * fretGap;
  return (
    <svg
      className="chord-diagram"
      viewBox="0 0 124 150"
      width={size}
      height={(size * 150) / 124}
      role="img"
      aria-label={`Diagrama de ${chord.name} (${chord.short})`}
    >
      {/* cejuela */}
      <rect x={left - 2} y={top - 5} width={gap * 5 + 4} height={6} rx={2} fill="#f7ecdf" />
      {/* trastes */}
      {Array.from({ length: frets }, (_, f) => (
        <line key={f} x1={left} x2={left + gap * 5} y1={top + (f + 1) * fretGap} y2={top + (f + 1) * fretGap} stroke="#8a5a33" strokeWidth={2} />
      ))}
      {/* cuerdas */}
      {chord.frets.map((_, i) => (
        <line key={i} x1={xFor(i)} x2={xFor(i)} y1={top} y2={bottom} stroke="#c4ad94" strokeWidth={1 + (5 - i) * 0.3} />
      ))}
      {chord.frets.map((f, i) => {
        const x = xFor(i);
        if (f === -1)
          return (
            <text key={i} x={x} y={top - 12} textAnchor="middle" fill="#ef7f55" fontSize={14} fontWeight={900}>
              ×
            </text>
          );
        if (f === 0) return <circle key={i} cx={x} cy={top - 16} r={5} fill="none" stroke="#2ec4b6" strokeWidth={2.2} />;
        const y = top + (f - 0.5) * fretGap;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={8} fill="#f2a93b" />
            <text x={x} y={y + 4.5} textAnchor="middle" fill="#241405" fontSize={11} fontWeight={900}>
              {chord.fingers[i]}
            </text>
          </g>
        );
      })}
      {/* nombres de cuerda */}
      {['Mi', 'La', 'Re', 'Sol', 'Si', 'Mi'].map((n, i) => (
        <text key={i} x={xFor(i)} y={bottom + 16} textAnchor="middle" fill="#c4ad94" fontSize={8.5} fontWeight={800}>
          {n}
        </text>
      ))}
    </svg>
  );
}
