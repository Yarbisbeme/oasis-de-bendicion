'use client';

/** no: nada que publicar · mas: hay cambios · va: publicando · hecho: ya está en la web · sale: se despide */
export type Fase = 'no' | 'mas' | 'va' | 'hecho' | 'sale';

/** El único botón del panel que toca la web. Las dos líneas del + son las mismas que dibujan el ✓. */
export function Publicar({ fase, partes, alPulsar }: { fase: Fase; partes: string; alPulsar: () => void }) {
  return (
    <button type="button" className={`publicar ${fase}`} disabled={fase !== 'mas'} aria-label={`Publicar en la web: ${partes}`} onClick={alPulsar}>
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="27" pathLength="1" />
        <line className="corta" x1="19.5" y1="30" x2="40.5" y2="30" />
        <line className="larga" x1="19.5" y1="30" x2="40.5" y2="30" />
      </svg>
      <span className="que-publica" aria-hidden="true">Publicar {partes}</span>
    </button>
  );
}
