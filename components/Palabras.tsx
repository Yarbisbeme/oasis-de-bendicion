import { Fragment, type CSSProperties } from 'react';
import { anchoDeTitulo } from '@/contenido/portada';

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

/** Un título grande. La letra se achica sola si una palabra no cabe. "quieto": sin la entrada animada. */
export function Titulo({ texto, como: Como = 'h2', quieto }: { texto: string; como?: 'h1' | 'h2'; quieto?: boolean }) {
  const cabe = { '--em': anchoDeTitulo(texto) } as CSSProperties;
  return quieto ? <Como style={cabe}>{texto}</Como> : <Como data-split="" style={cabe}><Palabras texto={texto} efecto="sube" /></Como>;
}
