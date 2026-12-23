'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';

/* En el celular la barra va abajo y de ella suben dos hojas: las secciones (la O) y las partes de la página (su nombre).
   Se abre una a la vez: abrir una cierra la otra. Se cierran con Escape, con «atrás», tocando fuera o deslizándolas hacia abajo. */

const EVENTO = 'hoja-baja', DESLIZA = 'barra-desliza';

/** Abre la hoja con ese nombre y cierra la que estuviera abierta. */
export const abrirHojaBaja = (nombre: string) => dispatchEvent(new CustomEvent<string | null>(EVENTO, { detail: nombre }));

/** Deslizar a los lados sobre la barra: 1 es la parte siguiente, -1 la anterior. */
export const avisarDeslizar = (paso: 1 | -1) => dispatchEvent(new CustomEvent<1 | -1>(DESLIZA, { detail: paso }));
export function useDeslizar(alDeslizar: (paso: 1 | -1) => void) {
  const ultimo = useRef(alDeslizar);
  useEffect(() => { ultimo.current = alDeslizar; });
  useEffect(() => {
    const oir = (e: Event) => ultimo.current((e as CustomEvent<1 | -1>).detail);
    addEventListener(DESLIZA, oir);
    return () => removeEventListener(DESLIZA, oir);
  }, []);
}

/** Si hay una entrada en el historial puesta por una hoja abierta: «atrás» la quita y cierra la hoja en vez de salir de la página.
    Es una sola para las dos hojas: pasar de una a otra no añade otra. */
let enHistoria = false;
/** Si una hoja abierta dejó su entrada: lo que se elige en ella la sustituye, para que «atrás» no tenga que pasar dos veces. */
export const hojaEnHistoria = () => enHistoria;

/** Si la hoja de ese nombre está abierta, cómo cerrarla y lo que necesita para cerrarse deslizándola hacia abajo. */
export function useHojaBaja(nombre: string) {
  const [abierta, setAbierta] = useState(false);
  useEffect(() => {
    const oir = (e: Event) => setAbierta((e as CustomEvent<string | null>).detail === nombre);
    addEventListener(EVENTO, oir);
    return () => removeEventListener(EVENTO, oir);
  }, [nombre]);

  /** navega: se cierra porque se va a otra página; esa página ya ocupa el sitio en el historial, así que no se vuelve atrás. */
  const poner = useCallback((v: boolean, navega = false) => {
    if (!v && enHistoria) { enHistoria = false; if (!navega) history.back(); }
    setAbierta(v);
  }, []);

  useEffect(() => {
    if (!abierta) return;
    if (!enHistoria) { history.pushState({ ...history.state, hojaBaja: true }, ''); enHistoria = true; }
    const atras = () => { if (!enHistoria) return; enHistoria = false; dispatchEvent(new CustomEvent<string | null>(EVENTO, { detail: null })); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') poner(false); };
    addEventListener('popstate', atras);
    document.addEventListener('keydown', tecla);
    document.documentElement.classList.add('sin-scroll');
    return () => { removeEventListener('popstate', atras); document.removeEventListener('keydown', tecla); document.documentElement.classList.remove('sin-scroll'); };
  }, [abierta, poner]);

  // hacia abajo desde arriba del todo: la hoja sigue el dedo y, pasado un trecho o con un gesto rápido, se va
  const toque = useRef<{ y: number; t: number; dy: number } | null>(null);
  const gestos = {
    onTouchStart: (e: TouchEvent<HTMLElement>) => { toque.current = e.currentTarget.scrollTop <= 0 ? { y: e.touches[0].clientY, t: Date.now(), dy: 0 } : null; },
    onTouchMove: (e: TouchEvent<HTMLElement>) => {
      const g = toque.current, el = e.currentTarget;
      if (!g) return;
      g.dy = Math.max(0, e.touches[0].clientY - g.y);
      el.style.transition = 'none';
      el.style.translate = g.dy ? `0 ${g.dy}px` : '';
    },
    onTouchEnd: (e: TouchEvent<HTMLElement>) => {
      const g = toque.current, el = e.currentTarget;
      toque.current = null;
      el.style.transition = '';
      if (g && (g.dy > 90 || (g.dy > 36 && g.dy / (Date.now() - g.t) > 0.5))) {
        poner(false);
        // se va desde donde la soltaste; la próxima vez sube desde su sitio
        setTimeout(() => { el.style.translate = ''; }, 400);
      } else el.style.translate = '';
    },
  };
  return [abierta, poner, gestos] as const;
}

/** Si alguna hoja está abierta: mientras tanto, deslizar sobre la barra no cambia nada. */
export const hayHojaAbierta = () => !!document.querySelector('.barra.abierta, .hoja-baja.abierta');

/** Pone lo de la página en el medio de la barra de abajo. En computadora ese hueco no se ve. */
export function EnBarra({ children }: { children: ReactNode }) {
  const [lugar, setLugar] = useState<HTMLElement | null>(null);
  useEffect(() => setLugar(document.getElementById('barra-pagina')), []);
  return lugar ? createPortal(children, lugar) : null;
}
