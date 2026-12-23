'use client';

import { LOGO } from '@/contenido/logo';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { BotonEnvio, Llegando } from './Espera';
import { abrirHojaBaja, useHojaBaja } from './HojaBaja';
import { Instalar } from './Instalar';

/** La O del logo: en el celular es el botón que abre las secciones. */
const O = { src: '/img/logo/o-color.webp', ancho: 407, alto: 1204 };

/**
 * La misma barra de la web. En computadora: logo, secciones en texto, "Ver la web" y el menú de la persona.
 * En el celular va abajo, al alcance del pulgar: la O abre las secciones y la cuenta, y en el medio cada página pone lo suyo
 * (en Contenido, sus partes con las flechas, la vista previa y el asistente). Si la página no pone nada, se ve su nombre.
 */
export function Barra({ admin, nombre, salir }: { admin: boolean; nombre: string; salir: () => Promise<void> }) {
  const ruta = usePathname();
  const [abierto, setAbierto] = useHojaBaja('secciones');
  const secciones: [string, string, string][] = [
    ['/panel', 'Contenido', 'Las partes de la web'], ['/panel/instagram', 'Instagram', 'Publicaciones y reels'], ['/panel/asistente', 'Asistente', 'Textos con la voz de la iglesia'],
    ['/panel/reserva', 'Reserva', 'Lo que sale si nadie publica'], ['/panel/historial', 'Historial', 'Publicaciones y cambios'], ['/panel/metricas', 'Métricas', 'Visitas a la web'],
    ...(admin ? [['/panel/equipo', 'Equipo', 'Quién entra al panel'] as [string, string, string]] : []),
  ];
  const aqui = secciones.find(([href]) => href === ruta)?.[1] ?? '';

  useEffect(() => setAbierto(false), [ruta, setAbierto]);

  const cerrar = () => setAbierto(false);
  // al tocar otra sección el menú sigue abierto, con su aviso de carga, y se cierra cuando la página responde
  const alTocar = (href: string) => () => { if (href === ruta) cerrar(); };
  return (
    <header className={abierto ? 'barra abierta' : 'barra'}>
      <Link href="/panel" className="barra-logo"><img src={LOGO.src} width={LOGO.ancho} height={LOGO.alto} alt="Oasis de Bendición, panel" /></Link>
      <button type="button" className="barra-menu" aria-label="Secciones del panel" aria-expanded={abierto} aria-controls="barra-hoja" onClick={() => (abierto ? cerrar() : abrirHojaBaja('secciones'))}>
        <img src={O.src} width={O.ancho} height={O.alto} alt="" />
      </button>
      {/* aquí pone cada página lo suyo; vacío, se ve el nombre de la sección */}
      <div className="barra-pagina" id="barra-pagina" />
      <span className="barra-aqui" aria-hidden="true">{aqui}</span>
      <div className="fondo-bajo" aria-hidden="true" onClick={cerrar} />
      <div className="barra-hoja hoja-baja" id="barra-hoja">
        <nav aria-label="Panel">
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
