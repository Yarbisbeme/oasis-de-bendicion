'use client';

import { LOGO } from '@/contenido/logo';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type MouseEvent, type TouchEvent } from 'react';
import { BotonEnvio, Llegando } from './Espera';
import { AvisosBarra, Insignia, sinLeer, useBandeja } from './Bandeja';
import { abrirHojaBaja, avisarDeslizar, hayHojaAbierta, hojaEnHistoria, useHojaBaja } from './HojaBaja';
import { Instalar } from './Instalar';
import { marcarPaso } from './paso';

/** La O del logo: en el celular es el botón que abre las secciones. */
const O = { src: '/img/logo/o-color.webp', ancho: 407, alto: 1204 };

/**
 * La misma barra de la web. En computadora: logo, secciones en texto, "Ver la web" y el menú de la persona.
 * En el celular va abajo, al alcance del pulgar: la O, con el número de avisos sin leer, abre los avisos (en su pantalla), las secciones y la cuenta, y en el medio cada página pone lo suyo
 * (en Contenido, sus partes con las flechas, la vista previa y el asistente). Si la página no pone nada, se ve su nombre.
 * Deslizar sobre la barra: a los lados pasa de parte, hacia arriba o hacia abajo pasa de sección. Solo cuenta si el dedo
 * empieza en la barra, que no mueve la página, así que no choca con subir y bajar por el contenido.
 */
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
  const { bandeja } = useBandeja(), nuevas = bandeja?.nuevas ?? 0;

  // ir a otra página cierra la hoja; esa página ya ocupa el sitio en el historial
  useEffect(() => setAbierto(false, true), [ruta, setAbierto]);

  const cerrar = () => setAbierto(false);

  const toque = useRef<{ x: number; y: number } | null>(null), deslizo = useRef(false);
  const alEmpezar = (e: TouchEvent) => {
    const fuera = (e.target as Element).closest('.hoja-baja, .fondo-bajo');
    toque.current = fuera || hayHojaAbierta() || !matchMedia('(max-width:899px)').matches ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const alSoltar = (e: TouchEvent) => {
    const t = toque.current;
    toque.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) avisarDeslizar(dx < 0 ? 1 : -1);
    else if (Math.abs(dy) > 32 && Math.abs(dy) > 1.5 * Math.abs(dx)) {
      // hacia arriba la siguiente sección, hacia abajo la anterior; de la última se vuelve a la primera
      const i = Math.max(0, secciones.findIndex(([href]) => href === ruta)), n = secciones.length;
      marcarPaso('adelante');
      router.push(secciones[(i + (dy < 0 ? 1 : -1) + n) % n][0]);
    } else return;
    deslizo.current = true;
    setTimeout(() => { deslizo.current = false; }, 350);
  };
  // lo que se toca al terminar de deslizar no cuenta como toque
  const sinToque = (e: MouseEvent) => { if (deslizo.current) { e.preventDefault(); e.stopPropagation(); } };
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
    <header className={abierto ? 'barra abierta' : 'barra'} onTouchStart={alEmpezar} onTouchEnd={alSoltar} onClickCapture={sinToque}>
      <Link href="/panel" className="barra-logo"><img src={LOGO.src} width={LOGO.ancho} height={LOGO.alto} alt="Oasis de Bendición, panel" /></Link>
      <button type="button" className="barra-menu" aria-label={nuevas ? `Secciones del panel y avisos, ${nuevas} sin leer` : 'Secciones del panel y avisos'} aria-expanded={abierto} aria-controls="barra-hoja" onClick={() => (abierto ? cerrar() : abrirHojaBaja('secciones'))}>
        <img src={O.src} width={O.ancho} height={O.alto} alt="" />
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
              <span className="seccion">{texto}<small>{breve}</small></span><Llegando />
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
