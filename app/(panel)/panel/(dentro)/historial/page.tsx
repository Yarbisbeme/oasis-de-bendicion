import Link from 'next/link';
import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Copia } from '@/components/panel/Copia';
import { BotonEnvio } from '@/components/panel/Espera';
import { Partes } from '@/components/panel/Partes';
import { Registro } from '@/components/panel/Registro';
import { leerVersiones } from '@/servidor/borrador';
import { exigirEquipo } from '@/servidor/sesion';
import { recuperar } from '../../acciones';

const dia = new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Santo_Domingo' });
const hora = new Intl.DateTimeFormat('es-DO', { timeStyle: 'short', timeZone: 'America/Santo_Domingo' });

export default async function Historial({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [yo, { ver, antes, quien, area }] = await Promise.all([exigirEquipo(), searchParams]), cambios = ver === 'cambios';
  // en el celular las dos vistas van en la barra de abajo, como las partes de Contenido
  const pestanas = (
    <>
      <nav className="pestanas solo-ancho" aria-label="Historial">
        <Link href="/panel/historial" aria-current={cambios ? undefined : 'page'}>Publicaciones</Link>
        <Link href="/panel/historial?ver=cambios" aria-current={cambios ? 'page' : undefined}>Quién cambió qué</Link>
      </nav>
      <Partes etiqueta="Historial" actual={cambios ? 'cambios' : 'publicaciones'} items={[
        { clave: 'publicaciones', nombre: 'Publicaciones', breve: 'Las últimas 20 que salieron en la web', href: '/panel/historial' },
        { clave: 'cambios', nombre: 'Quién cambió qué', breve: 'Lo que cambia el equipo, aunque no se publique', href: '/panel/historial?ver=cambios' },
      ]} />
    </>
  );
  if (cambios) return <>{pestanas}<Registro desde={Number(antes) || undefined} quien={typeof quien === 'string' ? quien : undefined} area={typeof area === 'string' ? area : undefined} /></>;
  const versiones = await leerVersiones();
  return (
    <>
      {pestanas}
      <Cabeza titulo="Historial" meta="Las últimas 20 publicaciones. Puedes traer una anterior al borrador." />
      {versiones.length === 0 ? (
        <Vacio titulo="Todavía no hay publicaciones" texto="Cuando alguien publique desde Contenido, cada versión aparecerá aquí con su fecha y quién la publicó." />
      ) : (
        <ol className="versiones">
          {versiones.map((v, i) => {
            const f = new Date(v.publicado);
            return (
              <li key={v.id} className={i === 0 ? 'actual' : undefined}>
                <time dateTime={v.publicado}>{dia.format(f)}</time>
                <span className="quien"><span>{hora.format(f)}</span><span>{v.automatica ? 'Automático, con la reserva' : v.autor}</span></span>
                {i === 0 ? <span className="en-web">En la web</span> : (
                  <details className="confirma">
                    <summary>Traer al borrador</summary>
                    <form action={recuperar}>
                      <input type="hidden" name="id" value={v.id} />
                      <p>Reemplaza el borrador actual. La web no cambia hasta que alguien publique.</p>
                      <BotonEnvio className="boton fuerte" espera="Trayéndola…">Sí, traerla</BotonEnvio>
                    </form>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {yo.rol === 'admin' && <Copia />}
    </>
  );
}
