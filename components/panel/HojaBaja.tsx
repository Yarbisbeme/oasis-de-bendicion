'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/* En el celular la barra va abajo y de ella suben dos hojas: las secciones (la O) y las partes de la página (su nombre).
   Se abre una a la vez: abrir una cierra la otra. */

const EVENTO = 'hoja-baja';

/** Abre la hoja con ese nombre y cierra la que estuviera abierta. */
export const abrirHojaBaja = (nombre: string) => dispatchEvent(new CustomEvent<string>(EVENTO, { detail: nombre }));

/** Si la hoja de ese nombre está abierta. Con Escape se cierra, y mientras está abierta la página no se mueve por detrás. */
export function useHojaBaja(nombre: string) {
  const [abierta, setAbierta] = useState(false);
  useEffect(() => {
    const oir = (e: Event) => setAbierta((e as CustomEvent<string>).detail === nombre);
    addEventListener(EVENTO, oir);
    return () => removeEventListener(EVENTO, oir);
  }, [nombre]);
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierta(false); };
    document.addEventListener('keydown', tecla);
    document.documentElement.classList.add('sin-scroll');
    return () => { document.removeEventListener('keydown', tecla); document.documentElement.classList.remove('sin-scroll'); };
  }, [abierta]);
  const poner = useCallback((v: boolean) => setAbierta(v), []);
  return [abierta, poner] as const;
}

/** Pone lo de la página en el medio de la barra de abajo. En computadora ese hueco no se ve. */
export function EnBarra({ children }: { children: ReactNode }) {
  const [lugar, setLugar] = useState<HTMLElement | null>(null);
  useEffect(() => setLugar(document.getElementById('barra-pagina')), []);
  return lugar ? createPortal(children, lugar) : null;
}
