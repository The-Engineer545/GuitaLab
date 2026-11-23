/** Logo original de GuitaLab: una ficha ámbar con tres cuerdas, un traste y un dedo turquesa. */
export function Logo() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="16" fill="#f2a93b" />
      <rect x="29" y="12" width="6" height="40" rx="3" fill="#15100c" />
      <g stroke="#15100c" strokeWidth="3" strokeLinecap="round">
        <line x1="14" y1="22" x2="50" y2="22" />
        <line x1="14" y1="32" x2="50" y2="32" />
        <line x1="14" y1="42" x2="50" y2="42" />
      </g>
      <circle cx="22" cy="32" r="5" fill="#2ec4b6" />
    </svg>
  );
}
