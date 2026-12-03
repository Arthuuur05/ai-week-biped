// Marque Écho : un point d'où partent deux ondes (le challenge qui résonne).
export function MarqueEcho({ taille = 22 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="echo-g" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a89cf7" />
          <stop offset="1" stopColor="#4ade80" />
        </linearGradient>
      </defs>
      <circle cx="9" cy="16" r="4.5" fill="url(#echo-g)" />
      <path d="M16 8.5a10 10 0 0 1 0 15" stroke="url(#echo-g)" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 4a16 16 0 0 1 0 24" stroke="url(#echo-g)" strokeWidth="3" strokeLinecap="round" opacity=".55" />
    </svg>
  );
}
