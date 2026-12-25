import type { CSSProperties, ReactNode } from 'react';

/* Las formas de Métricas. Cada dato usa la que mejor lo explica:
   columnas para el tiempo, embudo para hasta dónde bajan, barra partida para las partes de un todo,
   y casillas más oscuras donde hay más visitas para los días y las horas. */

const n = new Intl.NumberFormat('es-DO').format;
/** Con menos que esto, un porcentaje cambia mucho con una sola visita. */
export const MINIMO = 20;
type Fila = { valor: string; total: number };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
/** Lo oscuro de una casilla: casi blanco sin visitas, tinta con las que más. */
const tono = (v: number, max: number) => (v ? `rgba(20,21,24,${(0.12 + 0.88 * (v / max)).toFixed(2)})` : 'rgba(20,21,24,.05)');

/** Un título que, si tiene explicación, la abre al tocarlo. */
export function Titulo({ texto, que, como = 'h2' }: { texto: string; que?: ReactNode; como?: 'h2' | 'span' }) {
  const t = como === 'h2' ? <h2>{texto}</h2> : <span>{texto}</span>;
  if (!que) return t;
  return <details className="que"><summary>{t}</summary><p>{que}</p></details>;
}

/** La tabla con los números exactos, para quien los quiera. */
function Numeros({ filas, cabeza }: { filas: { k: string; v: number }[]; cabeza: string }) {
  return (
    <details className="numeros">
      <summary>Ver los números</summary>
      <table>
        <thead><tr><th scope="col">{cabeza}</th><th scope="col">Visitas</th></tr></thead>
        <tbody>{filas.map((f) => <tr key={f.k}><th scope="row">{f.k}</th><td>{n(f.v)}</td></tr>)}</tbody>
      </table>
    </details>
  );
}

/**
 * Visitas en el tiempo: columnas anchas. Con pocas, cada una lleva su número encima;
 * con muchas, solo la más alta, y las fechas van salteadas.
 */
export function Columnas({ barras, titulo, que, pie, cabeza }: {
  barras: { corta: string; larga: string; total: number }[]; titulo: string; que?: ReactNode; pie?: ReactNode; cabeza: string;
}) {
  const max = Math.max(0, ...barras.map((b) => b.total)), pocas = barras.length <= 14, cada = pocas ? 1 : Math.ceil(barras.length / 6);
  const mayor = max ? barras.findIndex((b) => b.total === max) : -1;
  return (
    <figure className="b grafico columnas-m">
      <figcaption><Titulo texto={titulo} que={que} como="span" /></figcaption>
      {max ? (
        <div className="cols" role="img" aria-label={`${titulo}: ${barras.map((b) => `${b.larga}, ${n(b.total)}`).join('; ')}`}>
          {barras.map((b, i) => (
            <div key={b.larga} className={i === mayor ? 'col-m mas' : 'col-m'}>
              <span className="v">{pocas || i === mayor ? n(b.total) : ''}</span>
              <span className="area"><i style={{ height: `${(b.total / max) * 100}%` }} /></span>
              <em>{(barras.length - 1 - i) % cada === 0 ? b.corta : ''}</em>
            </div>
          ))}
        </div>
      ) : <p className="ayuda">Todavía no hay visitas en este período.</p>}
      {pie && max > 0 && <p className="pie">{pie}</p>}
      {max > 0 && <Numeros cabeza={cabeza} filas={[...barras].reverse().map((b) => ({ k: b.larga, v: b.total }))} />}
    </figure>
  );
}

/** Hasta dónde bajan: cada parte, más angosta que la anterior. La que se marca es donde más gente se va. */
export function Embudo({ pasos, base, marca, que, pie, vacio, className }: {
  pasos: Fila[]; base: number; marca?: string; que?: ReactNode; pie?: ReactNode; vacio: string; className?: string;
}) {
  const pocos = base < MINIMO;
  return (
    <section className={`b embudo${className ? ` ${className}` : ''}`}>
      <Titulo texto="Dónde se van" que={que} />
      {pasos.length && base ? (
        <ol>{pasos.map((x) => {
          const w = Math.max(2, Math.min(100, (x.total / base) * 100)), dentro = w >= 48, valor = pocos ? n(x.total) : `${pct(x.total, base)} %`;
          return (
            <li key={x.valor} className={x.valor === marca ? 'mas' : undefined}>
              <i style={{ width: `${w}%` }}>{dentro && <><span>{x.valor}</span><b>{valor}</b></>}</i>
              {!dentro && <span className="fuera">{x.valor} <b>{valor}</b></span>}
            </li>
          );
        })}</ol>
      ) : <p className="ayuda">{vacio}</p>}
      {pasos.length > 0 && pocos && <small>Pocos datos</small>}
      {pie && !pocos && <p className="pie">{pie}</p>}
    </section>
  );
}

/** Las partes de un todo en una sola barra, con lo que es cada una debajo. */
export function Partida({ titulo, partes, que, vacio, numeros, className }: {
  titulo: string; partes: Fila[]; que?: ReactNode; vacio: string; numeros?: Fila[]; className?: string;
}) {
  const total = partes.reduce((t, x) => t + x.total, 0), pocos = total < MINIMO;
  return (
    <section className={`b partida${className ? ` ${className}` : ''}`}>
      <Titulo texto={titulo} que={que} />
      {total ? (
        <>
          <div className="tira" role="img" aria-label={partes.map((x) => `${x.valor}: ${pocos ? n(x.total) : `${pct(x.total, total)} %`}`).join(', ')}>
            {partes.map((x, i) => x.total > 0 && <i key={x.valor} className={`p${i}`} style={{ flexGrow: x.total }} />)}
          </div>
          <ul className="leyenda" style={{ '--n': partes.length } as CSSProperties}>
            {partes.map((x, i) => <li key={x.valor} className={`p${i}`}><b>{pocos ? n(x.total) : `${pct(x.total, total)} %`}</b><span>{x.valor}</span></li>)}
          </ul>
          {pocos && <small>Pocos datos</small>}
          {numeros && <Numeros cabeza="Tiempo" filas={numeros.map((x) => ({ k: x.valor, v: x.total }))} />}
        </>
      ) : <p className="ayuda">{vacio}</p>}
    </section>
  );
}

/** Qué días entran: la semana en siete casillas, más oscuras con más visitas. */
export function Semana({ dias, vacio, className }: { dias: Fila[]; vacio: string; className?: string }) {
  const max = Math.max(0, ...dias.map((d) => d.total));
  return (
    <section className={`b casillas${className ? ` ${className}` : ''}`}>
      <h2>Qué días entran</h2>
      {max ? (
        <ol className="semana">{dias.map((d) => (
          <li key={d.valor} aria-label={`${d.valor}: ${n(d.total)}`}>
            <i style={{ background: d.total === max ? 'var(--gold)' : tono(d.total, max) }} />
            <span>{d.valor.slice(0, 1)}</span><b>{n(d.total)}</b>
          </li>
        ))}</ol>
      ) : <p className="ayuda">{vacio}</p>}
    </section>
  );
}

/** A qué hora entran: el día en 24 franjas, más oscuras con más visitas, y la hora con más. */
export function Horas({ horas, que, vacio, className }: { horas: { larga: string; total: number }[]; que?: ReactNode; vacio: string; className?: string }) {
  const max = Math.max(0, ...horas.map((h) => h.total)), pico = horas.find((h) => h.total === max);
  return (
    <section className={`b casillas${className ? ` ${className}` : ''}`}>
      <Titulo texto="A qué hora entran" que={que} />
      {max ? (
        <>
          <ol className="horas" role="img" aria-label={horas.filter((h) => h.total).map((h) => `${h.larga}: ${n(h.total)}`).join('; ')}>
            {horas.map((h) => <li key={h.larga} style={{ background: h.total === max ? 'var(--gold)' : tono(h.total, max) }} />)}
          </ol>
          <div className="reloj" aria-hidden="true"><span>12 a. m.</span><span>6 a. m.</span><span>12 p. m.</span><span>6 p. m.</span></div>
          {pico && <p className="pie">Más visitas {pico.larga.replace(/^De/, 'de')}.</p>}
          <Numeros cabeza="Hora" filas={horas.filter((h) => h.total).map((h) => ({ k: h.larga, v: h.total }))} />
        </>
      ) : <p className="ayuda">{vacio}</p>}
    </section>
  );
}
