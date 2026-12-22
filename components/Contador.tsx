'use client';

import { nombreRed } from '@/contenido/redes';
import { useEffect } from 'react';

let iniciado = false;

/** Cuenta visitas sin cookies ni identificadores: solo avisa qué pasó, no quién lo hizo. */
export function Contador() {
  useEffect(() => {
    if (iniciado) return;
    iniciado = true;
    const avisa = (datos: object) => { try { navigator.sendBeacon('/visita', JSON.stringify(datos)); } catch {} };
    const una = new Set<string>();
    const unaVez = (clave: 'ministerio' | 'accion', valor: string) => { if (!una.has(valor)) { una.add(valor); avisa({ [clave]: valor }); } };

    const entra = () => {
      const tipo = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
      if (tipo === 'reload' || tipo === 'back_forward') return;
      const de = document.referrer ? new URL(document.referrer).host : '';
      // si viene de otra página de esta web es la misma visita
      avisa({ pagina: location.pathname, llega: de !== location.host, desde: `${new URLSearchParams(location.search).get('utm_source') ?? ''} ${de}`.trim().slice(0, 300) });
    };
    if ((document as Document & { prerendering?: boolean }).prerendering) document.addEventListener('prerenderingchange', entra, { once: true });
    else entra();

    addEventListener('ministerio', (e) => unaVez('ministerio', (e as CustomEvent<string>).detail));
    addEventListener('click', (e) => {
      const href = (e.target as Element).closest?.('a')?.href ?? '';
      if (href.startsWith('https://www.google.com/maps/')) unaVez('accion', 'Cómo llegar');
      const red = nombreRed(href);
      if (red) unaVez('accion', red);
    }, true);
  }, []);
  return null;
}
