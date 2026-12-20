import type { SVGProps } from 'react';

const base: SVGProps<SVGSVGElement> = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

export const HomeIcon = () => (
  <svg {...base}>
    <path d="M3 11.5 12 4l9 7.5" />
    <path d="M5.5 10v9.5h13V10" />
    <path d="M10 19.5v-5h4v5" />
  </svg>
);

export const MusicIcon = () => (
  <svg {...base}>
    <path d="M9 18V6l11-2v12" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="17.5" cy="16" r="2.5" />
  </svg>
);

export const TunerIcon = () => (
  <svg {...base}>
    <path d="M4 17a8 8 0 1 1 16 0" />
    <path d="M12 17l4-6" />
    <circle cx="12" cy="17" r="1.4" fill="currentColor" />
  </svg>
);

export const PathIcon = () => (
  <svg {...base}>
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="6" r="2.5" />
    <path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" />
  </svg>
);

export const ChordIcon = () => (
  <svg {...base}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M9.5 3v18M14.5 3v18M5 8h14M5 13h14" />
    <circle cx="12" cy="10.5" r="1.3" fill="currentColor" />
  </svg>
);

export const UserIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="8.5" r="4" />
    <path d="M4.5 20.5c1.2-4 4.2-6 7.5-6s6.3 2 7.5 6" />
  </svg>
);

export const FlameIcon = () => (
  <svg {...base}>
    <path d="M12 21c-4 0-6.5-2.6-6.5-6 0-3.6 2.8-5.5 3.6-9 1.9 1.4 2.6 3.2 2.6 4.8 1.2-.8 1.9-2 2.1-3.4 2.6 2 4.7 4.6 4.7 7.6 0 3.4-2.5 6-6.5 6z" />
  </svg>
);

export const ShieldIcon = () => (
  <svg {...base}>
    <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const MicIcon = () => (
  <svg {...base}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  </svg>
);
