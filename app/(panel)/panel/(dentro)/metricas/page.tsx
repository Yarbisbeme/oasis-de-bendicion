import type { CSSProperties } from 'react';
import Link from 'next/link';
import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Llegando } from '@/components/panel/Espera';
import { fechaLarga, leerMetricas, RANGOS, type Barra, type Rango } from '@/servidor/metricas';
import { exigirEquipo } from '@/servidor/sesion';

const n = new Intl.NumberFormat('es-DO').format;
const PAGINAS: Record<string, string> = { '/': 'Inicio', '/fe': 'Nuestra fe' };
const PERIODO: Record<Rango, string> = { '7': 'en los últimos 7 días', '30': 'en los últimos 30 días', '90': 'en los últimos 3 meses', '365': 'en los últimos 12 meses' };

/** Redondea hacia arriba a un número fácil de leer. */
function techo(max: number) {
  if (max <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((x) => x * base).find((x) => x >= max && x % 2 === 0)!;
}

function Grafico({ barras, unidad }: { barras: Barra[]; unidad: string }) {
  const tope = techo(Math.max(...barras.map((b) => b.total))), cada = Math.ceil(barras.length / 5);
  return (
    <figure className="b grafico">
      <figcaption>Visitas por {unidad}</figcaption>
      <div className="plano" aria-hidden="true">
        {[tope, tope / 2, 0].map((v) => <span key={v} className="guia" style={{ bottom: `${(v / tope) * 100}%` }}>{n(v)}</span>)}
        <div className="columnas">
          {barras.map((b, i) => (
            <div key={b.larga} className={i > barras.length / 2 ? 'col fin' : 'col'} tabIndex={-1}>
              <i style={{ height: `${(b.total / tope) * 100}%` }} />
              <span className="globo"><b>{n(b.total)}</b> {b.larga}</span>
              {(barras.length - 1 - i) % cada === 0 && <em>{b.corta}</em>}
            </div>
          ))}
        </div>
      </div>
      <details className="numeros">
        <summary>Ver los números</summary>
        <table>
          <thead><tr><th scope="col">Fecha</th><th scope="col">Visitas</th></tr></thead>
          <tbody>{[...barras].reverse().map((b) => <tr key={b.larga}><th scope="row">{b.larga}</th><td>{n(b.total)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

function Lista({ titulo, filas, vacio, nota }: { titulo: string; filas: { valor: string; total: number }[]; vacio: string; nota?: string }) {
  const mayor = Math.max(1, ...filas.map((x) => x.total));
  return (
    <section className="b medida">
      <h2>{titulo}</h2>
      {filas.length ? (
        <ul>{filas.map((x) => (
          <li key={x.valor}><span>{x.valor}</span><b>{n(x.total)}</b><i style={{ '--w': `${(x.total / mayor) * 100}%` } as CSSProperties} /></li>
        ))}</ul>
      ) : <p className="ayuda">{vacio}</p>}
      {nota && <small>{nota}</small>}
    </section>
  );
}

export default async function Metricas({ searchParams }: { searchParams: Promise<{ dias?: string | string[] }> }) {
  await exigirEquipo();
  const { dias } = await searchParams;
  const rango: Rango = typeof dias === 'string' && Object.hasOwn(RANGOS, dias) ? (dias as Rango) : '30';
  const m = await leerMetricas(rango);
  const periodos = (
    <nav className="pestanas" aria-label="Período">
      {Object.entries(RANGOS).map(([k, texto]) => <Link key={k} href={`/panel/metricas?dias=${k}`} scroll={false} aria-current={k === rango ? 'page' : undefined}>{texto}<Llegando /></Link>)}
    </nav>
  );
  if (!m) return <><Cabeza titulo="Métricas" /><Vacio titulo="Las métricas no están instaladas" texto="Falta crear la tabla de visitas en la base de datos. Las instrucciones están en el README del proyecto." /></>;
  const unidad = rango === '365' ? 'mes' : rango === '90' ? 'semana' : 'día';
  const mejor = m.barras.reduce((a, b) => (b.total > a.total ? b : a), m.barras[0]);
  const datos = [
    { t: `Promedio por ${unidad}`, v: n(Math.round(m.total / Math.max(1, m.barras.length))), d: 'visitas' },
    mejor && mejor.total > 0 && { t: `${unidad === 'semana' ? 'La' : 'El'} ${unidad} con más visitas`, v: n(mejor.total), d: mejor.larga },
  ].filter(Boolean) as { t: string; v: string; d: string }[];
  return (
    <>
      <Cabeza titulo="Métricas">{periodos}</Cabeza>
      <div className="bento">
        <div className="b cifra">
          <b>{n(m.total)}</b>
          <p>{m.total === 1 ? 'visita' : 'visitas'} {PERIODO[rango]}</p>
          {m.cambio !== null && <p className={m.cambio > 0 ? 'sube' : m.cambio < 0 ? 'baja' : undefined}>{m.cambio === 0 ? 'Igual que en el período anterior' : `${m.cambio > 0 ? '↑' : '↓'} ${n(Math.abs(m.cambio))} % ${m.cambio > 0 ? 'más' : 'menos'} que en el período anterior`}</p>}
          {m.desde && <p>Se cuentan desde el {fechaLarga(m.desde)}.</p>}
        </div>
        {datos.map((x) => <div key={x.t} className="b dato"><span>{x.t}</span><b>{x.v}</b><small>{x.d}</small></div>)}
        <Grafico barras={m.barras} unidad={unidad} />
        <Lista titulo="Desde dónde llegan" filas={m.por.origen} vacio="Todavía no hay visitas." nota="Directo es quien escribe la dirección o abre un enlace que no dice de dónde viene, como casi siempre pasa en WhatsApp." />
        <Lista titulo="Ministerios que abren" filas={m.por.ministerio} vacio="Nadie ha abierto un ministerio en este período." />
        <Lista titulo="Qué tocan" filas={m.por.accion} vacio="Nadie ha tocado Cómo llegar ni las redes en este período." />
        <Lista titulo="Páginas" filas={m.por.pagina.map((x) => ({ ...x, valor: PAGINAS[x.valor] ?? x.valor }))} vacio="Todavía no hay visitas." />
        <Lista titulo="Con qué entran" filas={m.por.visita} vacio="Todavía no hay visitas." />
      </div>
      <p className="nota">Se guardan solo sumas por día, sin cookies ni datos de las personas. Mientras tengas la sesión del panel abierta, tus visitas no se cuentan.</p>
    </>
  );
}
