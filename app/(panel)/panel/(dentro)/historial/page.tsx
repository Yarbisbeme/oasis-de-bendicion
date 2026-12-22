import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Copia } from '@/components/panel/Copia';
import { leerVersiones } from '@/servidor/borrador';
import { exigirEquipo } from '@/servidor/sesion';
import { recuperar } from '../../acciones';

const dia = new Intl.DateTimeFormat('es-DO', { dateStyle: 'long', timeZone: 'America/Santo_Domingo' });
const hora = new Intl.DateTimeFormat('es-DO', { timeStyle: 'short', timeZone: 'America/Santo_Domingo' });

export default async function Historial() {
  const yo = await exigirEquipo();
  const versiones = await leerVersiones();
  return (
    <>
      <Cabeza etiqueta="Historial" titulo={<>Cada versión, <em>guardada</em></>} intro="Cada publicación queda aquí. Si algo salió mal, trae una versión anterior al borrador, revísala y publícala otra vez." />
      {versiones.length === 0 ? (
        <Vacio titulo="Todavía no hay publicaciones" texto="Cuando alguien publique desde Contenido, cada versión aparecerá aquí con su fecha y quién la publicó." />
      ) : (
        <ol className="linea">
          {versiones.map((v, i) => {
            const f = new Date(v.publicado);
            return (
              <li key={v.id} className={i === 0 ? 'actual' : undefined}>
                <span className="linea-punto" aria-hidden="true" />
                <div className="linea-dato">
                  <b>{dia.format(f)}</b>
                  <span>{hora.format(f)} · {v.autor}</span>
                </div>
                {i === 0 ? <span className="sello">En la web ahora</span> : (
                  <details className="confirma">
                    <summary className="boton">Traer al borrador</summary>
                    <form action={recuperar}>
                      <input type="hidden" name="id" value={v.id} />
                      <p>Reemplaza el borrador actual. La web no cambia hasta que alguien publique.</p>
                      <button className="boton fuerte">Sí, traerla</button>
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
