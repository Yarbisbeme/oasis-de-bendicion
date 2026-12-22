import type { ReactNode } from 'react';

/** El título de cada página. La barra ya dice dónde estás, así que el título solo lo leen los lectores de pantalla; se ve el dato o los controles de al lado. */
export function Cabeza({ titulo, meta, children }: { titulo: ReactNode; meta?: ReactNode; children?: ReactNode }) {
  return (
    <header className="cabeza">
      <h1 className="oculto">{titulo}</h1>
      {meta && <p className="cabeza-meta">{meta}</p>}
      {children}
    </header>
  );
}

/** Cuando todavía no hay nada que mostrar. */
export function Vacio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="vacio">
      <b>{titulo}</b>
      <p>{texto}</p>
    </div>
  );
}
