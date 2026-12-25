'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useBandeja } from './Bandeja';

/** Las secciones del panel, en el orden en que se suelen abrir. */
const SECCIONES = ['/panel', '/panel/instagram', '/panel/asistente', '/panel/reserva', '/panel/historial', '/panel/metricas', '/panel/avisos'];
const SOLO_ADMIN = ['/panel/equipo'];
/** Lo cargado vale cinco minutos; cada minuto se mira qué hace falta traer otra vez. Lo que sigue al día no se vuelve a pedir. */
const CADA = 60000;
/** Con el panel abierto pero sin nadie delante, no se sigue trayendo nada: cuesta datos del teléfono y trabajo al servidor. */
const QUIETO = 10 * 60000;

type Conexion = { saveData?: boolean; effectiveType?: string };

/**
 * Como en YBank: cuando el panel ya está abierto y quieto, trae por detrás todas las secciones con sus datos,
 * así pasar de una a otra (con el menú, deslizando sobre la barra o con atrás) no espera al servidor.
 * Si algo cambia (una acción del panel, o un aviso de que otra persona cambió algo), lo cargado se olvida y se trae de nuevo.
 * No carga nada con el ahorro de datos del teléfono puesto, en 2G, con la pestaña escondida ni tras diez minutos sin tocar el panel.
 */
export function Precarga({ admin }: { admin: boolean }) {
  const router = useRouter(), ruta = usePathname();
  const traer = useRef(() => {});
  const rutas = admin ? [...SECCIONES, ...SOLO_ADMIN] : SECCIONES;
  const clave = rutas.join();

  useEffect(() => {
    const lista = clave.split(',');
    let parado = false, espera: ReturnType<typeof setTimeout> | undefined, tocado = Date.now();
    const sePuede = () => {
      const c = (navigator as Navigator & { connection?: Conexion }).connection;
      return !parado && !document.hidden && navigator.onLine && Date.now() - tocado < QUIETO && !c?.saveData && !/2g/.test(c?.effectiveType ?? '');
    };
    // al volver a tocar después de un rato quieto, se trae lo que haga falta
    const toca = () => { const estaba = Date.now() - tocado >= QUIETO; tocado = Date.now(); if (estaba) todas(); };
    // cuando lo cargado se olvida (algo cambió), se trae otra vez; se espera un poco por si cambian varias cosas seguidas
    const otraVez = () => { clearTimeout(espera); espera = setTimeout(todas, 1500); };
    traer.current = () => { clearTimeout(espera); espera = setTimeout(todas, 400); };
    function todas() {
      if (!sePuede()) return;
      // lo que ya está cargado y al día no se vuelve a pedir
      for (const href of lista) router.prefetch(href, { kind: 'full', onInvalidate: otraVez });
    }
    // primero lo que se está viendo; después, sin estorbar
    const conCalma = 'requestIdleCallback' in window;
    const inicio = conCalma ? requestIdleCallback(todas, { timeout: 3000 }) : window.setTimeout(todas, 1200);
    const reloj = setInterval(todas, CADA);
    const alVolver = () => { if (!document.hidden) { tocado = Date.now(); todas(); } };
    document.addEventListener('visibilitychange', alVolver);
    addEventListener('online', todas);
    addEventListener('pointerdown', toca, { passive: true });
    addEventListener('keydown', toca, { passive: true });
    return () => {
      parado = true;
      if (conCalma) cancelIdleCallback(inicio); else clearTimeout(inicio);
      clearInterval(reloj); clearTimeout(espera);
      document.removeEventListener('visibilitychange', alVolver);
      removeEventListener('online', todas);
      removeEventListener('pointerdown', toca);
      removeEventListener('keydown', toca);
    };
  }, [router, clave]);
  // la sección que se está viendo no se trae por adelantado: al salir de ella, sí, para poder volver sin esperar
  useEffect(() => traer.current(), [ruta]);

  // un aviso nuevo quiere decir que alguien cambió algo: lo que se ve se pone al día y lo cargado por adelantado se trae otra vez
  const { bandeja, pendientes } = useBandeja();
  const huella = `${bandeja?.lista[0]?.id ?? ''}|${pendientes.map((a) => a.id).join()}`, antes = useRef(huella);
  useEffect(() => {
    if (antes.current === huella) return;
    antes.current = huella;
    router.refresh();
  }, [huella, router]);

  return null;
}
