'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BotonEnvio, Llegando } from './Espera';

/** La misma barra de la web: logo a la izquierda, secciones en texto, una sola acción marcada. En el celular las secciones bajan a una segunda fila. */
export function Barra({ admin, nombre, salir }: { admin: boolean; nombre: string; salir: () => Promise<void> }) {
  const ruta = usePathname();
  const enlace = (href: string, texto: string) => <Link href={href} aria-current={ruta === href ? 'page' : undefined}>{texto}<Llegando /></Link>;
  return (
    <header className="barra">
      <Link href="/panel" className="barra-logo"><img src="/img/w/logo-m.webp" width={190} height={180} alt="Oasis de Bendición, panel" /></Link>
      <nav aria-label="Panel">
        {enlace('/panel', 'Contenido')}
        {enlace('/panel/reserva', 'Reserva')}
        {enlace('/panel/historial', 'Historial')}
        {enlace('/panel/metricas', 'Métricas')}
        {admin && enlace('/panel/equipo', 'Equipo')}
      </nav>
      <a className="barra-web" href="/" target="_blank" rel="noopener">Ver la web <span aria-hidden="true">↗</span></a>
      <details className="yo">
        <summary>{nombre.split(' ')[0]}</summary>
        <div>
          <p><b>{nombre}</b><span>{admin ? 'Administrador' : 'Editor'}</span></p>
          <Link href="/panel/clave">Mi clave<Llegando /></Link>
          <form action={salir}><BotonEnvio espera="Saliendo…">Salir</BotonEnvio></form>
        </div>
      </details>
    </header>
  );
}
