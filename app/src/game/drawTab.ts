import type { TimedNote } from '../lessons/schema';
import type { Judgement } from './scoring';

export interface TabFrame {
  timeline: TimedNote[];
  /** Tiempo de la canción en segundos (negativo durante la cuenta). */
  songTime: number;
  judgements: (Judgement | null)[];
  /** Último resultado mostrado junto a la línea de golpe. */
  lastEvent: { judgement: Judgement; at: number } | null;
  /** Nota que se oye ahora mismo (texto), o null. */
  heard: string | null;
  /** Número grande de la cuenta inicial, o null. */
  countdown: number | null;
  /** Nombres de las cuerdas de arriba (1ª, la más aguda) a abajo. Por defecto, guitarra de 6. */
  stringLabels?: string[];
}

const COLORS = {
  bg: '#1d150f',
  string: '#8a5a33',
  label: '#c4ad94',
  hit: '#2ec4b6',
  upcoming: '#f2a93b',
  upcomingText: '#241405',
  perfect: '#2ec4b6',
  good: '#8fe0d8',
  miss: '#5a4033',
  missStroke: '#ef7f55',
  text: '#f7ecdf',
};

/** De arriba a abajo, como en la tablatura: 1ª cuerda (Mi agudo) arriba. */
const DEFAULT_LABELS = ['Mi', 'Si', 'Sol', 'Re', 'La', 'Mi'];

const FEEDBACK: Record<Judgement, { text: string; color: string }> = {
  perfect: { text: '¡Perfecto!', color: COLORS.perfect },
  good: { text: '¡Bien!', color: COLORS.good },
  miss: { text: 'Fallada', color: COLORS.missStroke },
};

export function layoutFor(width: number) {
  const hitX = Math.max(78, Math.round(width * 0.22));
  const pxPerSecond = width < 600 ? 130 : 170;
  return { hitX, pxPerSecond };
}

/** Dibuja la tablatura (una línea por cuerda) con las notas avanzando hacia la línea de golpe. */
export function drawTab(ctx: CanvasRenderingContext2D, width: number, height: number, f: TabFrame): void {
  const { hitX, pxPerSecond } = layoutFor(width);
  const top = 34;
  const bottom = height - 26;
  const labels = f.stringLabels ?? DEFAULT_LABELS;
  const gap = (bottom - top) / Math.max(1, labels.length - 1);
  const yFor = (stringNumber: number) => top + (stringNumber - 1) * gap;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  // Cuerdas y sus nombres
  ctx.font = '800 13px Nunito, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (let s = 1; s <= labels.length; s++) {
    const y = yFor(s);
    ctx.fillStyle = COLORS.label;
    ctx.fillText(labels[s - 1], 10, y);
    ctx.strokeStyle = COLORS.string;
    ctx.lineWidth = 1 + (s - 1) * 0.4;
    ctx.beginPath();
    ctx.moveTo(44, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Línea de golpe
  ctx.save();
  ctx.shadowColor = COLORS.hit;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = COLORS.hit;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hitX, top - 18);
  ctx.lineTo(hitX, bottom + 18);
  ctx.stroke();
  ctx.restore();

  // Notas
  const radius = Math.min(16, gap * 0.48);
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(radius * 1.05)}px Nunito, system-ui, sans-serif`;
  for (const n of f.timeline) {
    const x = hitX + (n.time - f.songTime) * pxPerSecond;
    const tail = Math.max(0, n.duration * pxPerSecond - radius * 3.2);
    if (x + tail < -radius || x > width + radius) continue;
    const y = yFor(n.string);
    const j = f.judgements[n.index];
    const fill = j === 'perfect' ? COLORS.perfect : j === 'good' ? COLORS.good : j === 'miss' ? COLORS.miss : COLORS.upcoming;

    if (tail > 0) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = fill;
      roundRect(ctx, x, y - 4, tail, 8, 4);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (j === 'miss') {
      ctx.strokeStyle = COLORS.missStroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = j === 'miss' ? COLORS.text : COLORS.upcomingText;
    ctx.fillText(String(n.fret), x, y + 1);
  }

  // Resultado de la última nota
  if (f.lastEvent) {
    const age = f.songTime - f.lastEvent.at;
    if (age >= 0 && age < 0.8) {
      const fb = FEEDBACK[f.lastEvent.judgement];
      ctx.globalAlpha = 1 - age / 0.8;
      ctx.fillStyle = fb.color;
      ctx.font = '900 16px Nunito, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(fb.text, hitX, 14);
      ctx.globalAlpha = 1;
    }
  }

  // Nota que se oye
  if (f.heard) {
    ctx.font = '800 13px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.label;
    ctx.fillText(`Oigo: ${f.heard}`, width - 12, 14);
  }

  // Cuenta inicial
  if (f.countdown !== null) {
    ctx.fillStyle = 'rgba(21, 16, 12, 0.55)';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '900 72px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.upcoming;
    ctx.fillText(String(f.countdown), width / 2, height / 2);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
