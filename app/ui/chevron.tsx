/** Chevron des panneaux repliables : pointe vers le bas, se retourne à l'ouverture (CSS). */
export function Chevron() {
  return (
    <svg
      className="chevron"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
