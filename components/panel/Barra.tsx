'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icono, type NombreIcono } from './Iconos';

const iniciales = (nombre: string) => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/** En la computadora, una columna oscura a la izquierda. En el celular, arriba el logo y la cuenta, y abajo las pestañas al alcance del pulgar. */
export function Barra({ admin, nombre, salir }: { admin: boolean; nombre: string; salir: () => Promise<void> }) {
  const ruta = usePathname();
  const enlace = (href: string, texto: string, icono: NombreIcono) => (
    <Link href={href} aria-current={ruta === href ? 'page' : undefined}><Icono nombre={icono} /><span>{texto}</span></Link>
  );
  return (
    <header className="lado">
      <Link href="/panel" className="lado-logo"><img src="/img/w/logo-m.webp" width={190} height={180} alt="Oasis de Bendición, panel" /></Link>
      <nav aria-label="Panel" className="lado-nav">
        {enlace('/panel', 'Contenido', 'contenido')}
        {enlace('/panel/historial', 'Historial', 'historial')}
        {enlace('/panel/metricas', 'Métricas', 'metricas')}
        {admin && enlace('/panel/equipo', 'Equipo', 'equipo')}
      </nav>
      <a className="lado-web" href="/" target="_blank" rel="noopener"><Icono nombre="web" /><span>Ver la web</span></a>
      <details className="yo">
        <summary>
          <span className="avatar" aria-hidden="true">{iniciales(nombre)}</span>
          <span className="yo-texto"><b>{nombre.split(' ')[0]}</b><small>{admin ? 'Administrador' : 'Editor'}</small></span>
        </summary>
        <div>
          <Link href="/panel/clave"><Icono nombre="clave" />Mi clave</Link>
          <form action={salir}><button><Icono nombre="salir" />Salir</button></form>
        </div>
      </details>
    </header>
  );
}
