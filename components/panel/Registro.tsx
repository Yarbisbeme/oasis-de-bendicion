import Link from 'next/link';
import { Suspense } from 'react';
import { leerBorrador } from '@/servidor/borrador';
import { AREAS, leerRegistro, type Area } from '@/servidor/registro';
import { conPermiso } from '@/servidor/sesion';
import { clienteSesion } from '@/servidor/supabase';
import { contar, type Cambio, type Contado, type Fila } from '@/contenido/registro';
import { Cabeza, Vacio } from './Cabeza';
import { FiltroPersona } from './FiltroRegistro';
import './avisos.css';

const dia = new Intl.DateTimeFormat('es-DO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Santo_Domingo' });
const hora = new Intl.DateTimeFormat('es-DO', { timeStyle: 'short', timeZone: 'America/Santo_Domingo' });

function Lado({ c, lado }: { c: Cambio; lado: 'antes' | 'despues' }) {
  const v = c[lado];
  if (!v) return null;
  return <div><dt>{lado === 'antes' ? (c.despues ? 'Antes' : 'Quitó') : c.antes ? 'Ahora' : 'Agregó'}</dt><dd className={lado}>{c.foto ? <img src={v} alt="" loading="lazy" /> : v}</dd></div>;
}

type Momento = { id: number; cuando: string; nombre: string; nota: string; dia: string; partes: (Contado & { id: number })[] };

/** Lo que una persona hizo de una vez (un aviso con varios campos, por ejemplo) se cuenta junto. */
function juntar(filas: Fila[], c: Parameters<typeof contar>[1]): Momento[] {
  const r: Momento[] = [];
  for (const f of filas) {
    const contado = contar(f, c);
    if (!contado) continue;
    const ultimo = r.at(-1), parte = { ...contado, id: f.id };
    if (ultimo && ultimo.cuando === f.cuando && ultimo.nombre === f.nombre) { ultimo.partes.push(parte); if (!ultimo.nota && f.nota) ultimo.nota = f.nota; continue; }
    r.push({ id: f.id, cuando: f.cuando, nombre: f.nombre, nota: f.nota ?? '', dia: dia.format(new Date(f.cuando)), partes: [parte] });
  }
  return r;
}

const enlace = (p: { quien?: string; area?: string; antes?: number }) => {
  const q = new URLSearchParams({ ver: 'cambios' });
  if (p.quien) q.set('quien', p.quien);
  if (p.area) q.set('area', p.area);
  if (p.antes) q.set('antes', String(p.antes));
  return `/panel/historial?${q}`;
};

/** Quién cambió cada cosa y qué decía antes. Lo escribe la base de datos al avisar, al publicar y al guardar. */
export async function Registro({ desde, quien, area }: { desde?: number; quien?: string; area?: string }) {
  const yo = await conPermiso('editor');
  const filtroArea = area && area in AREAS ? (area as Area) : undefined;
  const [r, borrador, gente] = await Promise.all([
    leerRegistro(desde, { quien, area: filtroArea }), leerBorrador(),
    clienteSesion().then((s) => s.from('perfiles').select('id, nombre').order('nombre')).then((x) => (x.data ?? []) as { id: string; nombre: string }[]),
  ]);
  if (!r) return <Vacio titulo="El registro todavía no está instalado" texto="Falta ejecutar la última migración en la base de datos." />;
  const momentos = juntar(r.filas, borrador?.contenido), dias = [...new Set(momentos.map((m) => m.dia))];
  const areas = (Object.keys(AREAS) as Area[]).filter((a) => a !== 'equipo' || yo?.rol === 'admin');
  return (
    <>
      <Cabeza titulo="Quién cambió qué" meta="Se guarda un año y nadie puede editarlo." />
      <div className="filtros-registro">
        <nav className="pestanas-registro" aria-label="Qué mostrar">
          <Link href={enlace({ quien })} aria-current={!filtroArea ? 'page' : undefined}>Todo</Link>
          {areas.map((a) => <Link key={a} href={enlace({ quien, area: a })} aria-current={filtroArea === a ? 'page' : undefined}>{AREAS[a]}</Link>)}
        </nav>
        <Suspense><FiltroPersona gente={gente} actual={quien ?? ''} /></Suspense>
      </div>
      {!momentos.length && <Vacio titulo={desde ? 'No hay nada más antiguo' : quien || filtroArea ? 'No hay cambios con lo que elegiste' : 'Todavía no hay cambios anotados'} texto="Se anota desde que se instaló: lo de antes no aparece aquí." />}
      {dias.map((d) => (
        <section key={d} className="registro">
          <h2>{d}</h2>
          <ul>
            {momentos.filter((m) => m.dia === d).map((m) => (
              <li key={m.id}>
                <p><b>{m.nombre}</b><time dateTime={m.cuando}>{hora.format(new Date(m.cuando))}</time></p>
                <div>
                  {m.partes.length > 1 && <p className="registro-que">Cambios en {[...new Set(m.partes.map((p) => p.donde))].join(', ').replace(/, ([^,]*)$/, ' y $1')}</p>}
                  {m.nota && <p className="registro-nota">«{m.nota}»</p>}
                  {m.partes.map((c) => (
                    <div key={c.id} className="registro-parte">
                      <p className={m.partes.length > 1 ? 'registro-sub' : 'registro-que'}>{c.donde}: {c.que}</p>
                      {c.cambios.slice(0, 8).map((x, i) => (
                        <div key={i} className="registro-cambio">
                          {x.que && <span>{x.que}</span>}
                          {(x.antes || x.despues) && <dl><Lado c={x} lado="antes" /><Lado c={x} lado="despues" /></dl>}
                        </div>
                      ))}
                      {c.cambios.length > 8 && <small>Y {c.cambios.length - 8} cambios más aquí.</small>}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {r.mas && <Link className="boton" href={enlace({ quien, area: filtroArea, antes: r.filas.at(-1)!.id })}>Ver más antiguos</Link>}
    </>
  );
}
