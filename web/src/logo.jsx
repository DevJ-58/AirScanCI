import { useId } from "react";

/** Logo AirScan : le Plateau d'Abidjan et sa lagune dans une bulle d'air. */
export function Logo({ taille = 36 }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="logo" viewBox="0 0 64 64" width={taille} height={taille} aria-hidden="true">
      <defs><clipPath id={id}><circle cx="32" cy="32" r="30" /></clipPath></defs>
      <circle cx="32" cy="32" r="30" fill="#4cc9ff" />
      <g clipPath={`url(#${id})`}>
        <g fill="#06121f">
          <rect x="15.5" y="27" width="7" height="21" rx="1" />
          <rect x="24.5" y="14" width="8.5" height="34" rx="1" />
          <rect x="28" y="8.5" width="1.6" height="6" />
          <path d="M34.5 48 L41 26.5 L47.5 48 Z" />
          <rect x="48.5" y="33" width="6" height="15" rx="1" />
        </g>
        <path d="M0 46.5c5-3 9 3 14 0s9-3 14 0 9 3 14 0 9-3 14 0 6 2 8 1V64H0Z" fill="#0284c7" />
        <path d="M8.5 21.5c3.8-3.4 8 1.6 12.3-0.9" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
