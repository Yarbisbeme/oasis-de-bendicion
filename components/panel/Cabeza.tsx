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

/** Las reglas de una sección: a un toque, para que arriba se vea primero lo que importa. */
export function Explica({ titulo = 'Cómo funciona', children }: { titulo?: string; children: ReactNode }) {
  return (
    <details className="explica">
      <summary>{titulo}</summary>
      <p>{children}</p>
    </details>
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
