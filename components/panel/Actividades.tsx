'use client';

import { useEffect, useRef, useState } from 'react';
import { cuando, dias, esFecha, estado, hoy, mesDe, sumarDias, vigentes, type Estado } from '@/contenido/actividades';
import { esVideo, MAX_ACTIVIDADES, MAX_DIAS_ACTIVIDAD, type Actividad, type Foto } from '@/contenido/tipos';
import { Hueco } from './Hueco';
import { T, Vivo, type Parte } from './Vivo';

type Borrador = Omit<Actividad, 'portada'> & { portada: Foto | null };
/** Las próximas no llevan marca: son casi todas. */
const ESTADO: Record<Estado, string> = { proxima: '', 'en-curso': 'En curso', terminada: 'Terminada' };
const SEIS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];

const aHora = (m?: number) => (m === undefined ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
const deHora = (v: string) => { const [h, m] = v.split(':').map(Number); return Number.isInteger(h) && Number.isInteger(m) ? h * 60 + m : undefined; };

/** Qué le falta o qué está mal, en palabras de quien edita. */
function problema(a: Borrador, otras: Actividad[]) {
  const falta = [!a.nombre.trim() && 'el nombre', !a.descripcion.trim() && 'la descripción', !esFecha(a.inicio) && 'la fecha', a.fin !== undefined && !esFecha(a.fin) && 'la fecha de fin', !a.portada && 'la foto'].filter(Boolean);
  if (falta.length) return `Falta ${falta.length > 1 ? `${falta.slice(0, -1).join(', ')} y ${falta.at(-1)}` : falta[0]}.`;
  if (a.fin && a.fin < a.inicio) return 'La fecha de fin es antes del inicio.';
  if (dias(a) > MAX_DIAS_ACTIVIDAD) return `Una actividad dura ${MAX_DIAS_ACTIVIDAD} días como máximo.`;
  if (otras.some((x) => x.inicio === a.inicio && x.nombre.trim().toLowerCase() === a.nombre.trim().toLowerCase())) return 'Ya hay una actividad con ese nombre ese día.';
  return '';
}

export function Actividades({ c, cambiar }: Parte) {
  const lista = c.actividades ?? [], dia = hoy();
  const [cual, setCual] = useState<number | 'nueva' | null>(lista.length ? null : 'nueva');
  const [limpiando, setLimpiando] = useState(false);
  const detalle = useRef<HTMLDivElement>(null);
  // las que siguen primero, por fecha; las terminadas al final
  const orden = lista.map((a, i) => ({ a, i, e: estado(a, dia) }))
    .sort((x, y) => Number(x.e === 'terminada') - Number(y.e === 'terminada') || (x.e === 'terminada' ? y.a.inicio.localeCompare(x.a.inicio) : x.a.inicio.localeCompare(y.a.inicio)));
  const terminadas = orden.filter((x) => x.e === 'terminada').length;
  const caben = lista.length < MAX_ACTIVIDADES;

  const abrir = (n: number | 'nueva') => { setCual(n); setLimpiando(false); };
  useEffect(() => { if (cual !== null) detalle.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [cual]);

  const editar = (i: number) => (f: (a: Actividad) => void) => cambiar((x) => { f(x.actividades![i]); });
  const quitar = (indices: number[]) => cambiar((x) => {
    x.actividades = (x.actividades ?? []).filter((_, i) => !indices.includes(i));
    if (!x.actividades.length) delete x.actividades;
  });

  const primera = vigentes(lista, dia)[0];
  return (
    <>
      <div className="escena papel cabecera">
        <div>
          <T c={c} cambiar={cambiar} k="actividadesRotulo" como="ref" />
          <p className="mes" title="El mes sale solo, según la actividad">{mesDe(primera ?? { nombre: '', descripcion: '', inicio: dia, portada: { src: '', alt: '', ancho: 3, alto: 4 } })}</p>
        </div>
        <div><T c={c} cambiar={cambiar} k="actividadesVerso" como="verso" /><T c={c} cambiar={cambiar} k="actividadesRef" como="ref" /></div>
      </div>
      {lista.length > 0 && (
        <ul className="act-lista" aria-label="Actividades">
          {orden.map(({ a, i, e }) => (
            <li key={`${i}-${a.inicio}`} className={e === 'terminada' ? 'terminada' : undefined}>
              <button type="button" aria-pressed={cual === i} onClick={() => abrir(i)}>
                <img src={a.portada.src} srcSet={a.portada.srcSet} sizes="56px" alt="" />
                <span className="act-nombre">{a.nombre || 'Sin nombre'}</span>
                <span className="act-cuando">{esFecha(a.inicio) ? cuando(a) : 'Sin fecha'}</span>
                {ESTADO[e] && <span className="act-estado">{ESTADO[e]}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="acciones">
        {caben && cual !== 'nueva' && <button type="button" className="boton" onClick={() => abrir('nueva')}>Agregar actividad</button>}
        {terminadas > 0 && !limpiando && <button type="button" className="texto" onClick={() => setLimpiando(true)}>Quitar las terminadas</button>}
      </div>
      {!caben && <p className="nota">Caben {SEIS[MAX_ACTIVIDADES]} a la vez. Quita una que ya terminó para agregar otra.</p>}
      {limpiando && (
        <div className="aviso" role="alert">
          <p>¿Quitar {terminadas === 1 ? 'la actividad que ya terminó' : `las ${SEIS[terminadas] ?? terminadas} que ya terminaron`}? En la web ya no se ven. Desde Historial se pueden recuperar.</p>
          <div className="acciones">
            <button type="button" className="boton" onClick={() => setLimpiando(false)}>No, dejarlas</button>
            <button type="button" className="texto peligro" onClick={() => { quitar(orden.filter((x) => x.e === 'terminada').map((x) => x.i)); setLimpiando(false); setCual(null); }}>Sí, quitarlas</button>
          </div>
        </div>
      )}

      <div ref={detalle} className="act-detalle-panel">
        {cual === 'nueva' && caben && (
          <Nueva otras={lista} cancelar={lista.length ? () => setCual(null) : undefined} agregar={(a) => { cambiar((x) => { x.actividades = [...(x.actividades ?? []), a]; }); setCual(lista.length); }} />
        )}
        {typeof cual === 'number' && lista[cual] && (
          <Editar key={cual} a={lista[cual]} otras={lista.filter((_, i) => i !== cual)} editar={editar(cual)} quitar={() => { quitar([cual]); setCual(null); }} />
        )}
      </div>
    </>
  );
}

/** Los campos de una actividad. Sirve para la nueva y para las que ya están. */
function Campos({ a, cambiar, error }: { a: Borrador; cambiar: (f: (a: Borrador) => void) => void; error: string }) {
  const varios = a.fin !== undefined;
  const moverInicio = (v: string) => cambiar((x) => {
    // si ya tenía fin, se corre con el inicio y la actividad dura lo mismo
    if (x.fin && esFecha(x.fin) && esFecha(x.inicio) && esFecha(v)) x.fin = sumarDias(v, dias(x) - 1);
    x.inicio = v;
  });
  return (
    <section className="escena papel foto-y-texto">
      <Hueco etiqueta="foto de la actividad" medio={a.portada} cambiar={(m) => { if (!esVideo(m)) cambiar((x) => { x.portada = m; }); }} />
      <div>
        <Vivo como="titulo" nombre="Nombre" valor={a.nombre} max={60} ejemplo="Nombre de la actividad" cambiar={(v) => cambiar((x) => { x.nombre = v; })} />
        <Vivo como="lead" nombre="Descripción" valor={a.descripcion} max={280} ejemplo="Qué es, para quién y qué traer" cambiar={(v) => cambiar((x) => { x.descripcion = v; })} />
        <div className="fila">
          <div className="campo"><label htmlFor="act-inicio">{varios ? 'Empieza' : 'Fecha'}</label>
            <input id="act-inicio" type="date" required value={a.inicio} onChange={(e) => moverInicio(e.target.value)} />
          </div>
          <div className="campo"><label htmlFor="act-hora">Hora</label>
            <input id="act-hora" type="time" value={aHora(a.minutos)} onChange={(e) => cambiar((x) => { const m = deHora(e.target.value); if (m === undefined) delete x.minutos; else x.minutos = m; })} />
            <small>{a.minutos === undefined ? 'Opcional.' : <button type="button" className="texto" onClick={() => cambiar((x) => { delete x.minutos; })}>Sin hora</button>}</small>
          </div>
        </div>
        <label className="marca">
          <input type="checkbox" checked={varios} onChange={(e) => cambiar((x) => { if (e.target.checked) x.fin = esFecha(x.inicio) ? sumarDias(x.inicio, 1) : ''; else delete x.fin; })} />
          Dura varios días
        </label>
        {varios && (
          <div className="fila">
            <div className="campo"><label htmlFor="act-fin">Termina</label>
              <input id="act-fin" type="date" required min={a.inicio || undefined} value={a.fin} onChange={(e) => cambiar((x) => { x.fin = e.target.value; })} />
            </div>
          </div>
        )}
        <p className={error && !error.startsWith('Falta') ? 'error' : 'nota'} role="status">{error || `Se ve en la web desde que publiques hasta ${a.fin !== undefined ? 'su último día' : 'ese día'}, y después se quita sola.`}</p>
      </div>
    </section>
  );
}

/** Se llena aparte y entra al borrador cuando está completa: así nunca se guarda una actividad a medias. */
function Nueva({ otras, agregar, cancelar }: { otras: Actividad[]; agregar: (a: Actividad) => void; cancelar?: () => void }) {
  const [a, setA] = useState<Borrador>({ nombre: '', descripcion: '', inicio: '', portada: null });
  const error = problema(a, otras);
  return (
    <div className="act-form">
      <h3>Nueva actividad</h3>
      <Campos a={a} error={error} cambiar={(f) => setA((v) => { const n = structuredClone(v); f(n); return n; })} />
      <div className="acciones">
        <button type="button" className="boton fuerte" disabled={!!error} onClick={() => {
          const { fin, minutos, ...resto } = a;
          agregar({ ...resto, nombre: a.nombre.trim(), descripcion: a.descripcion.trim(), portada: a.portada!, ...(fin && fin !== a.inicio ? { fin } : {}), ...(minutos !== undefined ? { minutos } : {}) });
        }}>Agregar al borrador</button>
        {cancelar && <button type="button" className="boton" onClick={cancelar}>Cancelar</button>}
      </div>
    </div>
  );
}

function Editar({ a, otras, editar, quitar }: { a: Actividad; otras: Actividad[]; editar: (f: (a: Actividad) => void) => void; quitar: () => void }) {
  const [quitando, setQuitando] = useState(false);
  return (
    <div className="act-form">
      <Campos a={a} error={problema(a, otras)} cambiar={(f) => editar((x) => f(x as Borrador))} />
      {!quitando && <button type="button" className="texto peligro" onClick={() => setQuitando(true)}>Quitar esta actividad</button>}
      {quitando && (
        <div className="aviso" role="alert">
          <p>¿Quitar <b>{a.nombre}</b>? Sale de la web cuando se publique. Desde Historial se puede recuperar.</p>
          <div className="acciones">
            <button type="button" className="boton" onClick={() => setQuitando(false)}>No, dejarla</button>
            <button type="button" className="texto peligro" onClick={quitar}>Sí, quitarla</button>
          </div>
        </div>
      )}
    </div>
  );
}
