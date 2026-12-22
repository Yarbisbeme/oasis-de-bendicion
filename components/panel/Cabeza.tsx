import type { ReactNode } from 'react';

/** El título de cada página: grande y apretado como en la web, con un dato al lado si hace falta. */
export function Cabeza({ titulo, meta, children }: { titulo: ReactNode; meta?: ReactNode; children?: ReactNode }) {
  return (
    <header className="cabeza">
      <h1>{titulo}</h1>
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
