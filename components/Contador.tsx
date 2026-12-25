'use client';

import { SECCIONES } from '@/contenido/medidas';
import { nombreRed } from '@/contenido/redes';
import { useEffect } from 'react';

let iniciado = false;
/** La única marca que la web deja en el aparato: dice que ya entró antes. No lleva nombre, número ni fecha. */
const MARCA = 'oasis-vino';
/** Segundos sin tocar ni mover la página: desde ahí deja de contar el tiempo, como una pestaña olvidada. */
const QUIETO = 90;
const MAX = 1800;

/** Qué toque es, de los que no son redes ni el mapa. */
function toqueDe(el: Element): string | null {
  if (el.matches('.burger')) return 'Menú';
  if (el.matches('.act-abrir')) return 'Actividades: calendario';
  if (el.matches('#actividades button')) return 'Actividades: ver otra';
  if (el.matches('a.step')) {
    const a = el.getAttribute('href');
    return a === '#reuniones' ? 'Primer paso: Reuniones' : a === '/fe' ? 'Primer paso: Nuestra fe' : a === '#ministerios' ? 'Primer paso: Ministerios' : 'Primer paso: Escríbenos';
  }
  if (el.matches('#reuniones a.btn.line')) return 'Escríbenos';
  if (el instanceof HTMLAnchorElement && el.host === location.host && el.pathname === '/fe' && location.pathname !== '/fe') return 'Nuestra fe';
  return null;
}

/** Cuenta visitas sin cookies ni identificadores: solo avisa qué pasó, no quién lo hizo. */
export function Contador() {
  useEffect(() => {
    if (iniciado) return;
    iniciado = true;
    const avisa = (datos: object) => { try { return navigator.sendBeacon('/visita', JSON.stringify(datos)); } catch { return false; } };
    const una = new Set<string>();
    let toco = false;
    const unaVez = (clave: 'ministerio' | 'accion', valor: string) => { toco = true; if (!una.has(valor)) { una.add(valor); avisa({ [clave]: valor }); } };

    addEventListener('ministerio', (e) => unaVez('ministerio', (e as CustomEvent<string>).detail));
    addEventListener('click', (e) => {
      const el = (e.target as Element).closest?.('a,button');
      if (!el) return;
      toco = true;
      const toque = toqueDe(el);
      if (toque) return unaVez('accion', toque);
      const href = (e.target as Element).closest?.('a')?.href ?? '';
      if (href.startsWith('https://www.google.com/maps/')) unaVez('accion', 'Cómo llegar');
      const red = nombreRed(href);
      if (red) unaVez('accion', red);
    }, true);
    // deslizar las actividades con el dedo también es tocarlas; el carrusel se mueve solo al abrir, eso no cuenta
    let dedo = 0;
    const enActividades = (e: Event) => (e.target as Element).closest?.('#actividades');
    for (const g of ['pointerdown', 'touchstart', 'wheel']) addEventListener(g, (e) => { if (enActividades(e)) dedo = Date.now(); }, { passive: true, capture: true });
    addEventListener('scroll', (e) => { if (Date.now() - dedo < 3000 && enActividades(e)) unaVez('accion', 'Actividades: ver otra'); }, { passive: true, capture: true });

    const entra = () => {
      const tipo = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
      if (tipo === 'reload' || tipo === 'back_forward') return;
      const de = document.referrer ? new URL(document.referrer).host : '';
      // si viene de otra página de esta web es la misma visita
      const llega = de !== location.host, busca = new URLSearchParams(location.search), fuente = busca.get('utm_source') ?? '';
      let vuelve: boolean | undefined;
      try { vuelve = localStorage.getItem(MARCA) === '1'; localStorage.setItem(MARCA, '1'); } catch {}
      const volante = fuente === 'volante' ? (busca.get('utm_campaign') ?? '').slice(0, 60) : undefined;
      avisa({ pagina: location.pathname, llega, desde: `${fuente} ${de}`.trim().slice(0, 300), ...(llega && vuelve !== undefined && { vuelve }), ...(llega && volante !== undefined && { volante }) });
      // la dirección de los volantes no se queda pegada: si alguien la comparte, ya no diría «volante»
      if (volante !== undefined) { busca.delete('utm_source'); busca.delete('utm_campaign'); history.replaceState(history.state, '', `${location.pathname}${busca.toString() ? `?${busca}` : ''}${location.hash}`); }

      // hasta dónde bajan: una parte cuenta cuando llega a la mitad de la pantalla; el pie, apenas se ve
      const cola: string[] = [];
      let espera: ReturnType<typeof setTimeout> | undefined;
      const manda = () => { clearTimeout(espera); if (cola.length) avisa({ secciones: cola.splice(0) }); };
      // qué actividad ven: la que muestra el carrusel cuando llegan a esa parte, y cada una que pasen después
      const actividades = new Set<string>();
      let enActividadesYa = false;
      const actividad = (nombre: string | null | undefined) => { if (nombre && enActividadesYa && !actividades.has(nombre)) { actividades.add(nombre); avisa({ actividad: nombre }); } };
      addEventListener('actividad', (e) => actividad((e as CustomEvent<string>).detail));
      if (location.pathname === '/') {
        const nombres = new Map<Element, string>();
        const visto = (io: IntersectionObserver) => (es: IntersectionObserverEntry[]) => {
          for (const e of es) {
            if (!e.isIntersecting) continue;
            io.unobserve(e.target);
            cola.push(nombres.get(e.target)!);
            if (nombres.get(e.target) === 'Actividades') { enActividadesYa = true; actividad(e.target.getAttribute('data-actividad')); }
            clearTimeout(espera);
            espera = setTimeout(manda, 3000);
          }
        };
        const mitad: IntersectionObserver = new IntersectionObserver((es) => visto(mitad)(es), { rootMargin: '0px 0px -50% 0px' });
        const pie: IntersectionObserver = new IntersectionObserver((es) => visto(pie)(es));
        for (const [sel, nombre] of SECCIONES) {
          const el = document.querySelector(sel);
          if (!el) continue;
          nombres.set(el, nombre);
          (nombre === 'Final' ? pie : mitad).observe(el);
        }
      }

      // cuánto se quedan: solo con la página a la vista y alguien moviéndola de vez en cuando
      let segundos = 0, enviados = 0, cerrado = false, bajo = false, movio = Date.now();
      const vivo = () => { movio = Date.now(); };
      for (const g of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(g, vivo, { passive: true, capture: true });
      addEventListener('scroll', () => { vivo(); if (scrollY > innerHeight / 2) bajo = true; }, { passive: true });
      setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - movio < QUIETO * 1000 && segundos < MAX) segundos++; }, 1000);
      const sale = () => {
        clearTimeout(espera);
        const datos: { secciones?: string[]; segundos?: number; cierre?: true; nada?: boolean } = {};
        if (cola.length) datos.secciones = [...cola];
        const nuevos = segundos - enviados;
        if (!cerrado) Object.assign(datos, { cierre: true, segundos: nuevos }, llega && { nada: !bajo && !toco });
        else if (nuevos > 0) datos.segundos = nuevos;
        if (!Object.keys(datos).length || !avisa(datos)) return;
        cola.length = 0;
        enviados = segundos;
        cerrado = true;
      };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sale(); });
      addEventListener('pagehide', sale);
    };
    if ((document as Document & { prerendering?: boolean }).prerendering) document.addEventListener('prerenderingchange', entra, { once: true });
    else entra();
  }, []);
  return null;
}
