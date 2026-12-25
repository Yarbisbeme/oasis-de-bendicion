import type { CSSProperties } from 'react';
import Link from 'next/link';
import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Llegando } from '@/components/panel/Espera';
import { QrVolante } from '@/components/panel/QrVolante';
import { SITIO } from '@/contenido/iglesia';
import { NOMBRES_SECCIONES, PRIMERA, SIN_NADA, TRAMOS, VOLANTE, VUELVE } from '@/contenido/medidas';
import { fechaLarga, leerMetricas, RANGOS, type Barra, type Rango } from '@/servidor/metricas';
import { exigirEquipo } from '@/servidor/sesion';

const n = new Intl.NumberFormat('es-DO').format;
const PAGINAS: Record<string, string> = { '/': 'Inicio', '/fe': 'Nuestra fe' };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const h12 = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
type Fila = { valor: string; total: number };
const suma = (f: Fila[]) => f.reduce((t, x) => t + x.total, 0);
const de = (f: Fila[], valor: string) => f.find((x) => x.valor === valor)?.total ?? 0;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
/** 45 s, 2 min 10 s */
const durar = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}`);
const PERIODO: Record<Rango, string> = { '7': 'en los últimos 7 días', '30': 'en los últimos 30 días', '90': 'en los últimos 3 meses', '365': 'en los últimos 12 meses' };

/** Redondea hacia arriba a un número fácil de leer. */
function techo(max: number) {
  if (max <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((x) => x * base).find((x) => x >= max && x % 2 === 0)!;
}

function Grafico({ barras, titulo, fila = 'Fecha', orden = true, nota }: { barras: Barra[]; titulo: string; fila?: string; orden?: boolean; nota?: string }) {
  const tope = techo(Math.max(...barras.map((b) => b.total))), cada = Math.ceil(barras.length / 5);
  return (
    <figure className="b grafico">
      <figcaption>{titulo}</figcaption>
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
          <thead><tr><th scope="col">{fila}</th><th scope="col">Visitas</th></tr></thead>
          <tbody>{(orden ? [...barras].reverse() : barras).map((b) => <tr key={b.larga}><th scope="row">{b.larga}</th><td>{n(b.total)}</td></tr>)}</tbody>
        </table>
      </details>
      {nota && <small>{nota}</small>}
    </figure>
  );
}

/**
 * Con base, cada fila dice qué parte es de ella. Con fijo, las filas van en su orden (no de mayor a menor)
 * y se marca la más alta en vez de la primera.
 */
function Lista({ titulo, filas, vacio, nota, base, fijo, className }: { titulo: string; filas: Fila[]; vacio: string; nota?: string; base?: number; fijo?: boolean; className?: string }) {
  const mayor = Math.max(1, ...filas.map((x) => x.total)), escala = base ?? mayor;
  return (
    <section className={`b medida${fijo ? ' fijo' : ''}${className ? ` ${className}` : ''}`}>
      <h2>{titulo}</h2>
      {filas.length ? (
        <ul>{filas.map((x) => (
          <li key={x.valor} className={fijo && x.total === mayor ? 'mayor' : undefined}>
            <span>{x.valor}</span><b>{base ? `${pct(x.total, base)} %` : n(x.total)}</b><i style={{ '--w': `${Math.min(100, (x.total / escala) * 100)}%` } as CSSProperties} />
          </li>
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

  // las medidas nuevas se comparan con lo que se contó a la vez que ellas, no con todas las visitas
  const p = m.por, inicio = de(p.seccion, 'Portada'), veces = suma(p.tiempo), salidas = suma(p.salida), aparatos = suma(p.vuelve);
  const final = pct(de(p.seccion, 'Final'), inicio), solo = pct(de(p.salida, SIN_NADA), salidas), vuelven = pct(de(p.vuelve, VUELVE), aparatos);
  const comportamiento = [
    { t: 'Tiempo promedio', v: veces ? durar(de(p.segundos, 'total') / veces) : null, d: 'en cada página que abren' },
    { t: 'Llegan al final', v: final === null ? null : `${final} %`, d: 'de quienes abren Inicio' },
    { t: 'Se van sin hacer nada', v: solo === null ? null : `${solo} %`, d: 'sin bajar ni tocar' },
    { t: 'Vuelven', v: vuelven === null ? null : `${vuelven} %`, d: 'ya habían entrado antes' },
  ];
  const recorrido = NOMBRES_SECCIONES.map((valor) => ({ valor, total: de(p.seccion, valor) })).filter((x) => x.total > 0);
  const tramos = TRAMOS.map(([, valor]) => ({ valor, total: de(p.tiempo, valor) })).filter((x) => x.total > 0);
  const horas: Barra[] = Array.from({ length: 24 }, (_, h) => ({ corta: h12(h), larga: `De ${h12(h)} a ${h12((h + 1) % 24)}`, total: de(p.hora, String(h)) }));
  const pais = new Intl.DisplayNames(['es'], { type: 'region' });
  const paises = p.pais.map((x) => ({ valor: pais.of(x.valor) ?? x.valor, total: x.total }));
  const semana = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ valor: DIAS[d], total: m.semana[d] })).filter(() => m.total > 0);
  const vuelve = [PRIMERA, VUELVE].map((valor) => ({ valor, total: de(p.vuelve, valor) })).filter((x) => x.total > 0);
  const vacioNuevo = 'Todavía no hay datos en este período.';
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
        {comportamiento.some((x) => x.v) && comportamiento.map((x) => (
          <div key={x.t} className="b dato cuarto"><span>{x.t}</span><b>{x.v ?? 'Sin datos'}</b><small>{x.v ? x.d : 'todavía en este período'}</small></div>
        ))}
        <Grafico barras={m.barras} titulo={`Visitas por ${unidad}`} />
        <Lista titulo="Hasta dónde bajan" filas={recorrido} base={inicio} fijo vacio={vacioNuevo} nota="De cada 100 que abren Inicio, cuántos llegan a cada parte. Final es el pie de la página." />
        <Lista titulo="Cuánto se quedan" filas={tramos} base={veces} fijo vacio={vacioNuevo} nota="Cuenta solo el tiempo con la página a la vista. Si nadie la mueve en minuto y medio, deja de contar." />
        <Lista titulo="Desde dónde llegan" filas={p.origen} vacio="Todavía no hay visitas." nota="Directo es quien escribe la dirección o abre un enlace que no dice de dónde viene, como casi siempre pasa en WhatsApp. Volante es quien usa el código de abajo." />
        <Lista titulo="Qué tocan" filas={p.accion} vacio="Nadie ha tocado un botón o enlace en este período." />
        <Lista titulo="Ministerios que abren" filas={p.ministerio} vacio="Nadie ha abierto un ministerio en este período." />
        <Lista titulo="Páginas" filas={p.pagina.map((x) => ({ ...x, valor: PAGINAS[x.valor] ?? x.valor }))} vacio="Todavía no hay visitas." />
        {suma(p.hora) ? (
          <Grafico barras={horas} titulo="A qué hora entran" fila="Hora" orden={false} nota="Hora de República Dominicana." />
        ) : (
          <section className="b grafico"><h2 className="titulo-b">A qué hora entran</h2><p className="ayuda">{vacioNuevo}</p></section>
        )}
        <Lista titulo="Qué días entran" filas={semana} fijo vacio="Todavía no hay visitas." />
        <Lista titulo="Desde qué país" filas={paises} vacio={vacioNuevo} />
        <Lista titulo="Primera vez o vuelven" filas={vuelve} base={aparatos} fijo vacio={vacioNuevo} nota="Se sabe por una marca en el teléfono, sin nombre ni número. Quien borra los datos del navegador o entra desde otra app cuenta como primera vez." />
        <Lista titulo="Con qué entran" filas={p.visita} vacio="Todavía no hay visitas." />
        <section className="b medida volante">
          <h2>Para los volantes</h2>
          <QrVolante enlace={`${SITIO}${VOLANTE}`} />
          <small>Pon este código o el enlace en los volantes. Quien entre por ahí sale como Volante en Desde dónde llegan.</small>
        </section>
      </div>
      <p className="nota">Se guardan solo sumas por día, sin cookies ni datos de las personas. Para saber quién vuelve, el teléfono guarda una marca que no dice quién es. Mientras tengas la sesión del panel abierta, tus visitas no se cuentan.</p>
    </>
  );
}
