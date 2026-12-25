'use client';

import { MIOB } from '@/contenido/logo';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { BotonEnvio, Llegando } from './Espera';
import { AvisosBarra, Insignia, sinLeer, useBandeja } from './Bandeja';
import { abrirHojaBaja, avisarDeslizar, hojaEnHistoria, soltarHojas, useHojaBaja } from './HojaBaja';
import { Instalar } from './Instalar';
import { marcarPaso } from './paso';


/**
 * La misma barra de la web. En computadora: logo, secciones en texto, "Ver la web" y el menú de la persona.
 * En el celular va abajo, al alcance del pulgar: MIOB, con el número de avisos sin leer, abre los avisos (en su pantalla), las secciones y la cuenta, y en el medio cada página pone lo suyo
 * (en Contenido, sus partes con las flechas, la vista previa y el asistente). Si la página no pone nada, se ve su nombre.
 * Deslizar sobre la barra: a los lados pasa de parte, hacia arriba o hacia abajo pasa de sección. Solo cuenta si el dedo
 * empieza en la barra, que no mueve la página, así que no choca con subir y bajar por el contenido.
 */
/** Lo que tiene Contenido de distinto (tuyo sin avisar, nuevo de alguien, sin publicar), como lo dejó el editor. */
const RESUMEN = 'oasis-resumen-contenido';
function useResumen() {
  const [texto, setTexto] = useState('');
  useEffect(() => {
    try { setTexto(localStorage.getItem(RESUMEN) ? JSON.parse(localStorage.getItem(RESUMEN)!) : ''); } catch { /* sin almacenamiento: solo en Contenido */ }
    const oir = (e: Event) => setTexto((e as CustomEvent<string>).detail);
    addEventListener(RESUMEN, oir);
    return () => removeEventListener(RESUMEN, oir);
  }, []);
  return texto;
}

export function Barra({ admin, nombre, salir }: { admin: boolean; nombre: string; salir: () => Promise<void> }) {
  const ruta = usePathname();
  const router = useRouter();
  const [abierto, setAbierto, gestos] = useHojaBaja('secciones');
  const secciones: [string, string, string][] = [
    ['/panel', 'Contenido', 'Las partes de la web'], ['/panel/instagram', 'Instagram', 'Publicaciones y reels'], ['/panel/asistente', 'Asistente', 'Textos con la voz de la iglesia'],
    ['/panel/reserva', 'Reserva', 'Lo que sale si nadie publica'], ['/panel/historial', 'Historial', 'Publicaciones y cambios'], ['/panel/metricas', 'Métricas', 'Visitas a la web'],
    ...(admin ? [['/panel/equipo', 'Equipo', 'Quién entra al panel'] as [string, string, string]] : []),
  ];
  const aqui = secciones.find(([href]) => href === ruta)?.[1] ?? ({ '/panel/avisos': 'Avisos', '/panel/que-me-llega': 'Qué me llega' }[ruta] ?? '');
  const { bandeja } = useBandeja(), nuevas = bandeja?.nuevas ?? 0, resumen = useResumen();

  // ir a otra página cierra la hoja; esa página ya ocupa el sitio en el historial
  useEffect(() => setAbierto(false, true), [ruta, setAbierto]);

  const cerrar = () => setAbierto(false);

  // los gestos se escuchan en la barra misma y no con React: lo que cada página pone en el medio (las partes, las flechas)
  // llega por un portal, y para React esos toques son de la página, no de la barra
  const barra = useRef<HTMLElement>(null), ir = useRef<(paso: 1 | -1) => void>(() => {});
  useEffect(() => {
    ir.current = (paso) => {
      // hacia arriba la siguiente sección, hacia abajo la anterior; de la última se vuelve a la primera.
      // Desde una página que no es una sección (avisos, qué me llega), arriba va a la primera y abajo a la última
      // con una hoja abierta, la hoja se cierra y la sección nueva ocupa su entrada: «atrás» vuelve directo a donde estabas
      const i = secciones.findIndex(([href]) => href === ruta), n = secciones.length, destino = secciones[i < 0 ? (paso === 1 ? 0 : n - 1) : (i + paso + n) % n][0];
      marcarPaso(paso === 1 ? 'adelante' : 'atras');
      if (soltarHojas()) router.replace(destino); else router.push(destino);
    };
  });
  useEffect(() => {
    const el = barra.current;
    if (!el) return;
    let toque: { x: number; y: number } | null = null, deslizo = false, reloj: ReturnType<typeof setTimeout> | undefined;
    const empieza = (e: globalThis.TouchEvent) => {
      // lo que se toca dentro de una hoja es de la hoja: ahí se baja con el dedo y se recorre la lista
      const fuera = (e.target as Element).closest('.hoja-baja, .fondo-bajo');
      toque = fuera || e.touches.length > 1 || !matchMedia('(max-width:899px)').matches ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const suelta = (e: globalThis.TouchEvent) => {
      const t = toque;
      toque = null;
      if (!t) return;
      const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
      // con una hoja abierta también: la hoja se cierra y cambia la parte o la sección
      if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) avisarDeslizar(dx < 0 ? 1 : -1);
      else if (Math.abs(dy) > 32 && Math.abs(dy) > 1.5 * Math.abs(dx)) ir.current(dy < 0 ? 1 : -1);
      else return;
      deslizo = true;
      clearTimeout(reloj);
      reloj = setTimeout(() => { deslizo = false; }, 350);
    };
    // lo que se toca al terminar de deslizar no cuenta como toque
    const sinToque = (e: Event) => { if (deslizo) { e.preventDefault(); e.stopPropagation(); } };
    el.addEventListener('touchstart', empieza, { passive: true });
    el.addEventListener('touchend', suelta, { passive: true });
    const corta = () => { toque = null; };
    el.addEventListener('touchcancel', corta, { passive: true });
    el.addEventListener('click', sinToque, true);
    return () => {
      el.removeEventListener('touchstart', empieza);
      el.removeEventListener('touchend', suelta);
      el.removeEventListener('touchcancel', corta);
      el.removeEventListener('click', sinToque, true);
      clearTimeout(reloj);
    };
  }, []);
  // el teclado del celular: la barra se aparta solo mientras está abierto, no por tener un texto elegido.
  // Se nota porque lo que se ve de la pantalla encoge sin que la ventana cambie (sin contar acercar con dos dedos)
  useEffect(() => {
    const vv = window.visualViewport, raiz = document.documentElement;
    if (!vv) return;
    const mirar = () => raiz.classList.toggle('con-teclado', vv.scale < 1.05 && innerHeight - vv.height > 120);
    mirar();
    vv.addEventListener('resize', mirar);
    return () => { vv.removeEventListener('resize', mirar); raiz.classList.remove('con-teclado'); };
  }, []);
  // al tocar otra sección el menú sigue abierto, con su aviso de carga, y se cierra cuando la página responde
  // la sección elegida en la hoja ocupa la entrada que dejó la hoja: «atrás» vuelve directo a donde estabas
  const alTocar = (href: string) => (e: MouseEvent) => {
    if (href.split('#')[0] === ruta) return cerrar();
    marcarPaso('adelante');
    if (hojaEnHistoria()) { e.preventDefault(); router.replace(href); }
  };
  // «atrás», con el botón, el gesto del celular o el del navegador: lo de antes entra desde la izquierda
  useEffect(() => {
    const volver = () => marcarPaso('atras');
    addEventListener('popstate', volver);
    return () => removeEventListener('popstate', volver);
  }, []);
  return (
    <header ref={barra} className={abierto ? 'barra abierta' : 'barra'}>
      <Link href="/panel" className="barra-logo"><img src={MIOB.src} width={MIOB.ancho} height={MIOB.alto} alt="MIOB, panel" /></Link>
      <button type="button" className="barra-menu" aria-label={nuevas ? `Secciones del panel y avisos, ${nuevas} sin leer` : 'Secciones del panel y avisos'} aria-expanded={abierto} aria-controls="barra-hoja" onClick={() => (abierto ? cerrar() : abrirHojaBaja('secciones'))}>
        <img src={MIOB.src} width={MIOB.ancho} height={MIOB.alto} alt="" />
        <Insignia />
      </button>
      {/* aquí pone cada página lo suyo; vacío, se ve el nombre de la sección */}
      <div className="barra-pagina" id="barra-pagina" />
      <span className="barra-aqui" aria-hidden="true">{aqui}</span>
      <div className="fondo-bajo" aria-hidden="true" onClick={cerrar} />
      <div className="barra-hoja hoja-baja" id="barra-hoja" {...gestos}>
        <span className="hoja-asa" aria-hidden="true" />
        <nav aria-label="Panel">
          {/* en la computadora los avisos tienen su sitio en la barra */}
          {bandeja && (
            <Link href="/panel/avisos" className="solo-celular" aria-current={ruta === '/panel/avisos' ? 'page' : undefined} onClick={alTocar('/panel/avisos')}>
              <span className="seccion">Avisos<small>{sinLeer(nuevas)}</small></span><Insignia /><Llegando />
            </Link>
          )}
          {secciones.map(([href, texto, breve]) => (
            <Link key={href} href={href} aria-current={ruta === href ? 'page' : undefined} onClick={alTocar(href)}>
              <span className="seccion">{texto}<small className={href === '/panel' && resumen ? 'con-cambios' : undefined}>{href === '/panel' && resumen ? resumen : breve}</small></span><Llegando />
            </Link>
          ))}
        </nav>
        <div className="hoja-cuenta">
          <p><b>{nombre}</b><span>{admin ? 'Administrador' : 'Editor'}</span></p>
          <a href="/" target="_blank" rel="noopener">Ver la web <span aria-hidden="true">↗</span></a>
          <Link href="/panel/clave" onClick={alTocar('/panel/clave')}>Mi clave<Llegando /></Link>
          <Instalar />
          <form action={salir}><BotonEnvio espera="Saliendo…">Salir</BotonEnvio></form>
        </div>
      </div>
      <a className="barra-web" href="/" target="_blank" rel="noopener">Ver la web <span aria-hidden="true">↗</span></a>
      <AvisosBarra />
      <details className="yo">
        <summary>{nombre.split(' ')[0]}{!admin && <small>Editor</small>}</summary>
        <div>
          <p><b>{nombre}</b><span>{admin ? 'Administrador' : 'Editor'}</span></p>
          <Link href="/panel/clave">Mi clave<Llegando /></Link>
          <Instalar />
          <form action={salir}><BotonEnvio espera="Saliendo…">Salir</BotonEnvio></form>
        </div>
      </details>
    </header>
  );
}
