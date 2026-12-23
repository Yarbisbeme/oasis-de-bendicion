import Link from 'next/link';
import { leerBorrador } from '@/servidor/borrador';
import { leerRegistro } from '@/servidor/registro';
import { contar, type Cambio } from '@/contenido/registro';
import { Cabeza, Vacio } from './Cabeza';
import './avisos.css';

const dia = new Intl.DateTimeFormat('es-DO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Santo_Domingo' });
const hora = new Intl.DateTimeFormat('es-DO', { timeStyle: 'short', timeZone: 'America/Santo_Domingo' });

function Lado({ c, lado }: { c: Cambio; lado: 'antes' | 'despues' }) {
  const v = c[lado];
  if (!v) return null;
  return <div><dt>{lado === 'antes' ? (c.despues ? 'Antes' : 'Quitó') : c.antes ? 'Ahora' : 'Agregó'}</dt><dd className={lado}>{c.foto ? <img src={v} alt="" loading="lazy" /> : v}</dd></div>;
}

/** Quién cambió cada cosa y qué decía antes. Lo escribe la base de datos al guardar. */
export async function Registro({ desde }: { desde?: number }) {
  const [r, borrador] = await Promise.all([leerRegistro(desde), leerBorrador()]);
  if (!r) return <Vacio titulo="El registro todavía no está instalado" texto="Falta ejecutar la última migración en la base de datos." />;
  const cosas = r.filas.flatMap((f) => { const c = contar(f, borrador?.contenido); return c ? [{ ...f, ...c, dia: dia.format(new Date(f.cuando)) }] : []; });
  const dias = [...new Set(cosas.map((c) => c.dia))];
  return (
    <>
      <Cabeza titulo="Quién cambió qué" meta="Lo que cambia el equipo, aunque no se haya publicado. Se guarda un año y nadie puede editarlo." />
      {!cosas.length && <Vacio titulo={desde ? 'No hay nada más antiguo' : 'Todavía no hay cambios anotados'} texto="Se anota desde que se instaló: lo de antes no aparece aquí." />}
      {dias.map((d) => (
        <section key={d} className="registro">
          <h2>{d}</h2>
          <ul>
            {cosas.filter((c) => c.dia === d).map((c) => (
              <li key={c.id}>
                <p><b>{c.nombre}</b><time dateTime={c.cuando}>{hora.format(new Date(c.cuando))}</time></p>
                <div>
                <p className="registro-que">{c.donde}: {c.que}</p>
                {c.cambios.slice(0, 8).map((x, i) => (
                  <div key={i} className="registro-cambio">
                    {x.que && <span>{x.que}</span>}
                    {(x.antes || x.despues) && <dl><Lado c={x} lado="antes" /><Lado c={x} lado="despues" /></dl>}
                  </div>
                ))}
                {c.cambios.length > 8 && <small>Y {c.cambios.length - 8} cambios más aquí.</small>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {r.mas && <Link className="boton" href={`/panel/historial?ver=cambios&antes=${r.filas.at(-1)!.id}`}>Ver más antiguos</Link>}
    </>
  );
}
