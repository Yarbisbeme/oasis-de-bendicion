'use client';

import { LOGO } from '@/contenido/logo';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BotonEnvio, Llegando } from './Espera';
import { Instalar } from './Instalar';

/**
 * La misma barra de la web. En computadora: logo, secciones en texto, "Ver la web" y el menú de la persona.
 * En el celular: logo, la sección en la que estás y el botón redondo de la web, que abre todas las secciones
 * en letra grande con la cuenta debajo. Así queda una sola fila de pestañas: la de cada sección.
 */
export function Barra({ admin, nombre, salir }: { admin: boolean; nombre: string; salir: () => Promise<void> }) {
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  const secciones: [string, string][] = [
    ['/panel', 'Contenido'], ['/panel/instagram', 'Instagram'], ['/panel/asistente', 'Asistente'], ['/panel/reserva', 'Reserva'], ['/panel/historial', 'Historial'], ['/panel/metricas', 'Métricas'],
    ...(admin ? [['/panel/equipo', 'Equipo'] as [string, string]] : []),
  ];
  const aqui = secciones.find(([href]) => href === ruta)?.[1] ?? (ruta === '/panel/clave' ? 'Mi clave' : '');

  useEffect(() => setAbierto(false), [ruta]);
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('keydown', tecla);
    document.documentElement.classList.add('sin-scroll');
    return () => { document.removeEventListener('keydown', tecla); document.documentElement.classList.remove('sin-scroll'); };
  }, [abierto]);

  const cerrar = () => setAbierto(false);
  // al tocar otra sección el menú sigue abierto, con su aviso de carga, y se cierra cuando la página responde
  const alTocar = (href: string) => () => { if (href === ruta) cerrar(); };
  return (
    <header className={abierto ? 'barra abierta' : 'barra'}>
      <Link href="/panel" className="barra-logo" onClick={cerrar}><img src={LOGO.src} width={LOGO.ancho} height={LOGO.alto} alt="Oasis de Bendición, panel" /></Link>
      <span className="barra-aqui" aria-hidden="true">{aqui}</span>
      <button type="button" className="barra-menu" aria-label="Menú" aria-expanded={abierto} aria-controls="barra-hoja" onClick={() => setAbierto(!abierto)} />
      <div className="barra-hoja" id="barra-hoja">
        <nav aria-label="Panel">
          {secciones.map(([href, texto]) => <Link key={href} href={href} aria-current={ruta === href ? 'page' : undefined} onClick={alTocar(href)}>{texto}<Llegando /></Link>)}
        </nav>
        <div className="hoja-cuenta">
          <p><b>{nombre}</b> · {admin ? 'Administrador' : 'Editor'}</p>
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
