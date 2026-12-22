import type { ReactNode } from 'react';

/** El encabezado de cada página del panel: una etiqueta, el título grande de la web y, si hace falta, algo a la derecha. */
export function Cabeza({ etiqueta, titulo, intro, children }: { etiqueta: string; titulo: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="cabeza">
      <div>
        <p className="etiqueta"><span className="punto" aria-hidden="true" />{etiqueta}</p>
        <h1>{titulo}</h1>
        {intro && <p className="intro">{intro}</p>}
      </div>
      {children && <div className="cabeza-lado">{children}</div>}
    </header>
  );
}

/** Cuando todavía no hay nada que mostrar. */
export function Vacio({ titulo, texto, children }: { titulo: string; texto: string; children?: ReactNode }) {
  return (
    <div className="vacio">
      <b>{titulo}</b>
      <p>{texto}</p>
      {children}
    </div>
  );
}
