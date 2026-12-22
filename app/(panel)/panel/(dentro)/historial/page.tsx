import { Copia } from '@/components/panel/Copia';
import { leerVersiones } from '@/servidor/borrador';
import { exigirEquipo } from '@/servidor/sesion';
import { recuperar } from '../../acciones';

const fecha = new Intl.DateTimeFormat('es-DO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Santo_Domingo' });

export default async function Historial() {
  const yo = await exigirEquipo();
  const versiones = await leerVersiones();
  return (
    <>
      <h1>Historial</h1>
      <p className="intro">Cada publicación queda guardada. Si algo salió mal, trae una versión anterior al borrador, revísala y publícala.</p>
      {versiones.length === 0 ? (
        <p className="vacio">Todavía no se ha publicado nada desde el panel.</p>
      ) : (
        <ul className="lista">
          {versiones.map((v, i) => (
            <li key={v.id}>
              <div><b>{fecha.format(new Date(v.publicado))}</b><span>{v.automatica ? 'Automático, con la reserva' : v.autor}</span></div>
              {i === 0 ? <span className="ahora">Es la que está en la web</span> : (
                <details className="confirma">
                  <summary className="boton">Traer al borrador</summary>
                  <form action={recuperar}>
                    <input type="hidden" name="id" value={v.id} />
                    <p>Reemplaza el borrador actual. La web no cambia hasta que se publique.</p>
                    <button className="boton fuerte">Sí, traerla</button>
                  </form>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
      {yo.rol === 'admin' && <Copia />}
    </>
  );
}
