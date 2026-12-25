'use client';

import { useState } from 'react';
import { detalle, dias, esFecha, estado, hoy, mesDe, partes, sumarDias, vigentes } from '@/contenido/actividades';
import { esVideo, MAX_ACTIVIDADES, MAX_DIAS_ACTIVIDAD, type Actividad, type Foto } from '@/contenido/tipos';
import { Dias } from '../Dias';
import { Hueco } from './Hueco';
import { T, Vivo, type Parte } from './Vivo';
import { Suave } from './Suave';

type Borrador = Omit<Actividad, 'portada'> & { portada: Foto | null };
const VACIA: Borrador = { nombre: '', descripcion: '', inicio: '', portada: null };
const flecha = (d: string) => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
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

/** Mientras falta la fecha, o se está escribiendo, el calendario se dibuja con lo que se pueda. */
function paraVer(a: Borrador): Actividad {
  const { fin, ...resto } = a, inicio = esFecha(a.inicio) ? a.inicio : hoy();
  const dura = fin && esFecha(fin) && fin > inicio && dias({ inicio, fin }) <= MAX_DIAS_ACTIVIDAD;
  return { ...resto, inicio, ...(dura ? { fin } : {}), portada: a.portada ?? { src: '', alt: '', ancho: 3, alto: 4 } };
}

export function Actividades({ c, cambiar }: Parte) {
  const lista = c.actividades ?? [], dia = hoy();
  // el mismo orden de la web; las terminadas, que allá no salen, al final
  const orden = lista.map((a, i) => ({ a, i, e: estado(a, dia) }))
    .sort((x, y) => Number(x.e === 'terminada') - Number(y.e === 'terminada') || (x.e === 'terminada' ? y.a.inicio.localeCompare(x.a.inicio) : x.a.inicio.localeCompare(y.a.inicio)));
  const [cual, setCual] = useState<number | 'nueva'>(orden[0]?.i ?? 'nueva');
  const [nueva, setNueva] = useState<Borrador>(VACIA);
  const [aviso, setAviso] = useState<'quitar' | 'limpiar' | null>(null);
  const terminadas = orden.filter((x) => x.e === 'terminada'), caben = lista.length < MAX_ACTIVIDADES;

  const actual = typeof cual === 'number' ? lista[cual] : undefined, a: Borrador = actual ?? nueva;
  const abrir = (n: number | 'nueva') => { setCual(n); setAviso(null); };
  const editar = (f: (a: Borrador) => void) => (actual
    ? cambiar((x) => { f(x.actividades![cual as number] as Borrador); })
    : setNueva((v) => { const n = structuredClone(v); f(n); return n; }));
  const quitar = (indices: number[]) => {
    cambiar((x) => {
      x.actividades = (x.actividades ?? []).filter((_, i) => !indices.includes(i));
      if (!x.actividades.length) delete x.actividades;
    });
    // los que quedan se corren: se abre el primero en el orden de la web
    const queda = orden.find((x) => !indices.includes(x.i));
    abrir(queda ? queda.i - indices.filter((i) => i < queda.i).length : 'nueva');
  };
  const agregar = () => {
    const { fin, minutos, ...resto } = nueva;
    const lista2: Actividad = { ...resto, nombre: nueva.nombre.trim(), descripcion: nueva.descripcion.trim(), portada: nueva.portada!, ...(fin && fin !== nueva.inicio ? { fin } : {}), ...(minutos !== undefined ? { minutos } : {}) };
    cambiar((x) => { x.actividades = [...(x.actividades ?? []), lista2]; });
    setNueva(VACIA);
    abrir(lista.length);
  };

  const error = problema(a, lista.filter((x) => x !== actual)), e = actual && estado(actual, dia);
  const vista = paraVer(a), mes = mesDe(vista), lugar = orden.findIndex((x) => x.i === cual);
  return (
    <>
      <div className="escena actividades">
        <div className="act-cabeza">
          <div className="act-rotulo"><T c={c} cambiar={cambiar} k="actividadesRotulo" como="igual" corto /></div>
          <button type="button" className="act-abrir" disabled title="En la web abre el calendario del mes">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 4.5h12v10.5H3zM3 8h12M6.5 2.5v3.5M11.5 2.5v3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
            <span>Calendario</span>
          </button>
          <p className="act-mes" title="El mes sale solo, según la fecha"><span className="act-mes-nombre" key={mes}>{mes}</span>{esFecha(vista.inicio) && <span className="act-anio">{partes(vista.inicio)[0]}</span>}</p>
          <div className="act-lado"><T c={c} cambiar={cambiar} k="actividadesVerso" como="verso" /><T c={c} cambiar={cambiar} k="actividadesRef" como="ref" /></div>
        </div>

        <Dias a={vista} lista={[vista, ...vigentes(lista, dia).filter((x) => x !== actual)]} />

        <div className="act-pista" key={cual}>
          <div className="act-una">
            <Hueco etiqueta="foto de la actividad" medio={a.portada} cambiar={(m) => { if (!esVideo(m)) editar((x) => { x.portada = m; }); }} />
            <div className="act-txt">
              {detalle(vista) && <div className="act-detalle">{detalle(vista)}</div>}
              <h3><Vivo como="igual" ia="titulo" nombre="Nombre" valor={a.nombre} max={60} ejemplo="Nombre de la actividad" cambiar={(v) => editar((x) => { x.nombre = v; })} /></h3>
              <div className="act-desc"><Vivo como="igual" ia="texto" nombre="Descripción" valor={a.descripcion} max={280} ejemplo="Qué es, para quién y qué traer" cambiar={(v) => editar((x) => { x.descripcion = v; })} /></div>
            </div>
          </div>
        </div>

        {actual && lista.length > 1 && (
          <div className="act-control">
            <div className="act-barras" role="group" aria-label="Actividades">
              {orden.map(({ a: x, i }) => <button key={i} type="button" aria-label={`Ver ${x.nombre || 'la que no tiene nombre'}`} aria-current={i === cual ? 'true' : undefined} onClick={() => abrir(i)}><i /></button>)}
            </div>
            <div className="act-flechas">
              <button type="button" aria-label="Actividad anterior" disabled={lugar <= 0} onClick={() => abrir(orden[lugar - 1].i)}>{flecha('M11 3 5 9l6 6')}</button>
              <button type="button" aria-label="Actividad siguiente" disabled={lugar === orden.length - 1} onClick={() => abrir(orden[lugar + 1].i)}>{flecha('m7 3 6 6-6 6')}</button>
            </div>
          </div>
        )}
      </div>

      <div className="act-form">
        <h3>{actual ? 'Cuándo es' : 'Nueva actividad'}</h3>
        <Fechas a={a} cambiar={editar} />
        <p className={error && !error.startsWith('Falta') ? 'error' : 'nota'} role="status">{error || (e === 'terminada' ? 'Ya terminó y no se ve en la web.' : `Se ve en la web desde que publiques hasta ${a.fin !== undefined ? 'su último día' : 'ese día'}, y después se quita sola.`)}</p>
        <Suave>{!aviso && (
          <div className="acciones">
            {actual ? <>
              {caben && <button type="button" className="boton" onClick={() => abrir('nueva')}>Agregar actividad</button>}
              <button type="button" className="texto peligro" onClick={() => setAviso('quitar')}>Quitar esta actividad</button>
              {terminadas.length > 1 && <button type="button" className="texto" onClick={() => setAviso('limpiar')}>Quitar las terminadas</button>}
            </> : <>
              <button type="button" className="boton fuerte" disabled={!!error || !caben} onClick={agregar}>Agregar al borrador</button>
              {lista.length > 0 && <button type="button" className="boton" onClick={() => abrir(orden[0].i)}>Cancelar</button>}
            </>}
          </div>
        )}</Suave>
        {actual && !caben && <p className="nota">Caben {SEIS[MAX_ACTIVIDADES]} a la vez. Quita una que ya terminó para agregar otra.</p>}
        <Suave>{aviso && actual && (
          <div className="aviso" role="alert">
            {aviso === 'quitar'
              ? <p>¿Quitar <b>{actual.nombre}</b>? {e === 'terminada' ? 'En la web ya no se ve.' : 'Sale de la web cuando se publique.'} Desde Historial se puede recuperar.</p>
              : <p>¿Quitar las {SEIS[terminadas.length] ?? terminadas.length} que ya terminaron? En la web ya no se ven. Desde Historial se pueden recuperar.</p>}
            <div className="acciones">
              <button type="button" className="boton" onClick={() => setAviso(null)}>{aviso === 'quitar' ? 'No, dejarla' : 'No, dejarlas'}</button>
              <button type="button" className="texto peligro" onClick={() => quitar(aviso === 'quitar' ? [cual as number] : terminadas.map((x) => x.i))}>{aviso === 'quitar' ? 'Sí, quitarla' : 'Sí, quitarlas'}</button>
            </div>
          </div>
        )}</Suave>
      </div>
    </>
  );
}

function Fechas({ a, cambiar }: { a: Borrador; cambiar: (f: (a: Borrador) => void) => void }) {
  const varios = a.fin !== undefined;
  const moverInicio = (v: string) => cambiar((x) => {
    // si ya tenía fin, se corre con el inicio y la actividad dura lo mismo
    if (x.fin && esFecha(x.fin) && esFecha(x.inicio) && esFecha(v)) x.fin = sumarDias(v, dias(x) - 1);
    x.inicio = v;
  });
  return (
    <>
      <div className="act-fechas">
        <div className="campo"><label htmlFor="act-inicio">{varios ? 'Empieza' : 'Fecha'}</label>
          <input id="act-inicio" type="date" required value={a.inicio} onChange={(e) => moverInicio(e.target.value)} />
        </div>
        {varios && (
          <div className="campo"><label htmlFor="act-fin">Termina</label>
            <input id="act-fin" type="date" required min={a.inicio || undefined} value={a.fin} onChange={(e) => cambiar((x) => { x.fin = e.target.value; })} />
          </div>
        )}
        <div className="campo"><label htmlFor="act-hora">Hora</label>
          <input id="act-hora" type="time" value={aHora(a.minutos)} onChange={(e) => cambiar((x) => { const m = deHora(e.target.value); if (m === undefined) delete x.minutos; else x.minutos = m; })} />
          <small>{a.minutos === undefined ? 'Opcional.' : <button type="button" className="texto" onClick={() => cambiar((x) => { delete x.minutos; })}>Sin hora</button>}</small>
        </div>
      </div>
      <label className="marca">
        <input type="checkbox" checked={varios} onChange={(e) => cambiar((x) => { if (e.target.checked) x.fin = esFecha(x.inicio) ? sumarDias(x.inicio, 1) : ''; else delete x.fin; })} />
        Dura varios días
      </label>
    </>
  );
}
