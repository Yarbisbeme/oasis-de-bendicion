import { Fragment } from 'react';

/** Envuelve cada palabra para poder animarla. "sube": sale de una máscara. "luz": se ilumina con el scroll. */
export function Palabras({ texto, efecto }: { texto: string; efecto: 'sube' | 'luz' }) {
  return texto.split(/(\s+)/).map((t, i) => {
    if (!t) return null;
    if (/^\s+$/.test(t)) return <Fragment key={i}>{t}</Fragment>;
    return efecto === 'luz' ? (
      <span key={i} className="w">{t}</span>
    ) : (
      <span key={i} className="split-w"><span>{t}</span></span>
    );
  });
}

export function Titulo({ texto, como: Como = 'h2' }: { texto: string; como?: 'h1' | 'h2' }) {
  return <Como data-split=""><Palabras texto={texto} efecto="sube" /></Como>;
}
