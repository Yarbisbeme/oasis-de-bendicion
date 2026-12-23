'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/* Como en las apps del celular: lo nuevo entra desde la derecha y, al volver atrás, lo de antes entra desde la izquierda.
   La dirección se marca en <html> justo antes de cambiar; la página nueva la lee al aparecer (fluido.css). */

export type Paso = 'adelante' | 'atras';
let reloj: ReturnType<typeof setTimeout> | undefined;

export function marcarPaso(paso: Paso) {
  const raiz = document.documentElement;
  raiz.dataset.paso = paso;
  clearTimeout(reloj);
  // lo que llega después, cuando ya se entró, aparece como siempre
  reloj = setTimeout(() => { delete raiz.dataset.paso; }, 1200);
}

/**
 * La parte que se ve de una página, en la dirección: así «atrás» vuelve a la parte de antes en vez de salir de la página,
 * y un enlace abre la página en esa parte. reemplazar: no deja otra entrada, como al elegir desde una hoja que ya puso la suya.
 * paso: por qué lado entra; la parte anterior, por la izquierda.
 */
export function useParte<T extends string>(nombre: string, claves: readonly T[], porDefecto: T) {
  const pedida = useSearchParams().get(nombre) as T | null;
  const actual = pedida && claves.includes(pedida) ? pedida : porDefecto;
  const poner = useCallback((v: T, reemplazar = false, paso: Paso = 'adelante') => {
    if (v === actual) return;
    marcarPaso(paso);
    const u = new URL(location.href);
    if (v === porDefecto) u.searchParams.delete(nombre); else u.searchParams.set(nombre, v);
    history[reemplazar ? 'replaceState' : 'pushState'](null, '', u.pathname + u.search + u.hash);
  }, [actual, nombre, porDefecto]);
  return [actual, poner] as const;
}
