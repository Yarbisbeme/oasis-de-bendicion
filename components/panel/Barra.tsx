'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Barra({ admin, nombre, salir }: { admin: boolean; nombre: string; salir: () => Promise<void> }) {
  const ruta = usePathname();
  const enlace = (href: string, texto: string) => <Link href={href} aria-current={ruta === href ? 'page' : undefined}>{texto}</Link>;
  return (
    <header className="barra">
      <img src="/img/w/logo-m.webp" width={190} height={180} alt="Oasis de Bendición" />
      <nav aria-label="Panel">
        {enlace('/panel', 'Contenido')}
        {enlace('/panel/reserva', 'Reserva')}
        {enlace('/panel/historial', 'Historial')}
        {enlace('/panel/metricas', 'Métricas')}
        {admin && enlace('/panel/equipo', 'Equipo')}
      </nav>
      <details className="yo">
        <summary>{nombre.split(' ')[0]}</summary>
        <div><a href="/" target="_blank">Ver la web</a><Link href="/panel/clave">Mi clave</Link><form action={salir}><button>Salir</button></form></div>
      </details>
    </header>
  );
}
