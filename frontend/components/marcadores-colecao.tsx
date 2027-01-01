/** Selos do canto do card: capturado (✓ verde) e favorito (♥). Usados na Pokédex e na Coleção. */
export default function MarcadoresColecao({ favorito, capturado }: { favorito?: boolean; capturado?: boolean }) {
  if (!favorito && !capturado) return null;
  return (
    <span className="flex items-center gap-1">
      {favorito && (
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full bg-casco text-[13px] leading-none text-white shadow-[0_2px_0_0_var(--color-casco-escuro)]"
          title="Favorito"
          aria-label="Favorito"
          role="img"
        >
          ♥
        </span>
      )}
      {capturado && (
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1f9d55] text-white shadow-[0_2px_0_0_#13703b]"
          title="Capturado"
          aria-label="Capturado"
          role="img"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </span>
  );
}
