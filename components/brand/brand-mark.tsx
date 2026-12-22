/**
 * Símbolo: o tacho visto de cima. O metal usa a cor do texto em volta e a
 * comida usa a cena; fora de uma cena, a comida é a da Brasa.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <g transform="rotate(-32 24 24)">
        <g fill="none" stroke="currentColor" strokeWidth="4">
          <rect x="2.5" y="17" width="12" height="14" rx="6" />
          <rect x="33.5" y="17" width="12" height="14" rx="6" />
        </g>
        <circle cx="24" cy="24" r="16.5" fill="currentColor" />
        <circle cx="24" cy="24" r="11.8" fill="var(--food-base, #E2521B)" />
      </g>
      <path
        d="M16.5 27.5c0-6 4-9.5 8.5-9.5s6.5 3 6.5 6-2 4.5-4.5 4.5-3.5-1.5-3.5-3"
        fill="none"
        stroke="var(--food-light, #FFB65C)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
