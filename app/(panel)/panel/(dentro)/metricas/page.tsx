import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { Cabeza, Vacio } from '@/components/panel/Cabeza';
import { Llegando } from '@/components/panel/Espera';
import { OtrasFechas } from '@/components/panel/OtrasFechas';
import { QrVolante } from '@/components/panel/QrVolante';
import { leerPublicado } from '@/contenido';
import { finDe } from '@/contenido/actividades';
import { SITIO } from '@/contenido/iglesia';
import { corto as nombreCorto, NOMBRES_SECCIONES, PRIMERA, SIN_NADA, slugDe, TRAMOS, VOLANTE, VOLANTE_GENERAL, VUELVE } from '@/contenido/medidas';
import { corto, entre, fechaLarga, hoyEnRD, leerMetricas, mas, RANGOS, type Barra, type Fila, type Pedido, type Por, type Rango } from '@/servidor/metricas';
import { exigirEquipo } from '@/servidor/sesion';

const n = new Intl.NumberFormat('es-DO').format;
const PAGINAS: Record<string, string> = { '/': 'Inicio', '/fe': 'Nuestra fe' };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
/** Con menos que esto, un porcentaje cambia mucho con una sola visita: se dice que hay pocos datos. */
const MINIMO = 20;
const h12 = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const suma = (f: Fila[]) => f.reduce((t, x) => t + x.total, 0);
const de = (f: Fila[], valor: string) => f.find((x) => x.valor === valor)?.total ?? 0;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
/** 45 s, 2 min 10 s */
const durar = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}`);
const PERIODO: Record<Rango, string> = { '7': 'en los últimos 7 días', '30': 'en los últimos 30 días', '90': 'en los últimos 3 meses', '365': 'en los últimos 12 meses' };

/** Lo que el panel puede decir de un período: cada medida con su base, para no sacar porcentajes de casi nada. */
function medidas(p: Por) {
  const inicio = de(p.seccion, 'Portada'), veces = suma(p.tiempo), salidas = suma(p.salida), aparatos = suma(p.vuelve);
  return {
    inicio, veces, salidas, aparatos,
    tiempo: veces ? de(p.segundos, 'total') / veces : null,
    final: pct(de(p.seccion, 'Final'), inicio),
    reuniones: pct(de(p.seccion, 'Reuniones'), inicio),
    solo: pct(de(p.salida, SIN_NADA), salidas),
    vuelven: pct(de(p.vuelve, VUELVE), aparatos),
  };
}

/** Redondea hacia arriba a un número fácil de leer. */
function techo(max: number) {
  if (max <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((x) => x * base).find((x) => x >= max && x % 2 === 0)!;
}

/** Un título que, si tiene explicación, la abre al tocarlo. */
function Titulo({ texto, que }: { texto: string; que?: ReactNode }) {
  if (!que) return <h2>{texto}</h2>;
  return <details className="que"><summary><h2>{texto}</h2></summary><p>{que}</p></details>;
}

function Grafico({ barras, titulo, fila = 'Fecha', orden = true, que }: { barras: Barra[]; titulo: string; fila?: string; orden?: boolean; que?: ReactNode }) {
  const tope = techo(Math.max(...barras.map((b) => b.total))), cada = Math.ceil(barras.length / 5);
  return (
    <figure className="b grafico">
      <figcaption>{que ? <details className="que"><summary>{titulo}</summary><p>{que}</p></details> : titulo}</figcaption>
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
    </figure>
  );
}

/**
 * Con base, cada fila dice qué parte es de ella; si la base es muy chica, muestra los números y lo avisa.
 * Con fijo, las filas van en su orden (no de mayor a menor) y se marca la más alta, o la que diga marca.
 */
function Lista({ titulo, filas, vacio, que, base, fijo, marca, className }: {
  titulo: string; filas: Fila[]; vacio: string; que?: ReactNode; base?: number; fijo?: boolean; marca?: string; className?: string;
}) {
  const mayor = Math.max(1, ...filas.map((x) => x.total)), pocos = base !== undefined && base < MINIMO;
  const escala = base && !pocos ? base : mayor, resaltada = marca ?? (fijo ? filas.find((x) => x.total === mayor)?.valor : undefined);
  return (
    <section className={`b medida${fijo || marca ? ' fijo' : ''}${className ? ` ${className}` : ''}`}>
      <Titulo texto={titulo} que={que} />
      {filas.length ? (
        <ul>{filas.map((x) => (
          <li key={x.valor} className={x.valor === resaltada ? 'mayor' : undefined}>
            <span>{x.valor}</span><b>{base && !pocos ? `${pct(x.total, base)} %` : n(x.total)}</b><i className={x.total ? undefined : 'cero'} style={{ '--w': `${Math.min(100, (x.total / escala) * 100)}%` } as CSSProperties} />
          </li>
        ))}</ul>
      ) : <p className="ayuda">{vacio}</p>}
      {filas.length > 0 && pocos && <small>Pocos datos</small>}
    </section>
  );
}

/** Una cifra del período. Al tocarla se abre qué significa. */
function Dato({ titulo, valor, detalle, antes, significa }: { titulo: string; valor: string | null; detalle: string; antes?: string | null; significa: string }) {
  return (
    <details className="b dato cuarto">
      <summary>
        <span>{titulo}</span>
        <b>{valor ?? 'Pocos datos'}</b>
        {valor && <small>{detalle}</small>}
        {valor && antes && <small className="antes">{antes}</small>}
      </summary>
      <p>{significa}{!valor && ` La cifra sale cuando hay al menos ${MINIMO} visitas.`}</p>
    </details>
  );
}

/** «12 s más que antes», «3 puntos menos que antes», o nada si antes había muy pocos datos. */
function comparar(ahora: number | null, antes: number | null, baseAntes: number, como: (d: number) => string, igual = 1) {
  if (ahora === null || antes === null || baseAntes < MINIMO) return null;
  const d = ahora - antes;
  return Math.abs(d) < igual ? 'Igual que en el período anterior' : `${d > 0 ? '↑' : '↓'} ${como(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} que antes`;
}

export default async function Metricas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirEquipo();
  const q = await searchParams, texto = (k: string) => (typeof q[k] === 'string' ? (q[k] as string) : undefined);
  const dias = texto('dias'), desdeQ = texto('desde'), hastaQ = texto('hasta');
  const pedido: Pedido = desdeQ && hastaQ ? { desde: desdeQ, hasta: hastaQ } : { rango: dias && Object.hasOwn(RANGOS, dias) ? (dias as Rango) : '30' };
  const [m, contenido] = await Promise.all([leerMetricas(pedido), leerPublicado()]);
  const hoy = hoyEnRD(), propio = 'desde' in pedido && !!m?.completa;
  const rango = 'rango' in pedido ? pedido.rango : null;
  const periodos = (
    <nav className="pestanas" aria-label="Período">
      {Object.entries(RANGOS).map(([k, t]) => <Link key={k} href={`/panel/metricas?dias=${k}`} scroll={false} aria-current={!propio && k === (rango ?? '30') ? 'page' : undefined}>{t}<Llegando /></Link>)}
      {m?.completa !== false && <OtrasFechas desde={m?.inicio ?? mas(hoy, -6)} hasta={m?.fin ?? hoy} hoy={hoy} activa={propio} />}
    </nav>
  );
  if (!m) return <><Cabeza titulo="Métricas" /><Vacio titulo="Las métricas no están instaladas" texto="Falta crear la tabla de visitas en la base de datos. Las instrucciones están en el README del proyecto." /></>;

  const fechas = `del ${corto(m.inicio)} al ${corto(m.fin)}`;
  const enPeriodo = propio ? fechas : PERIODO[rango ?? '30'];
  const unidad = m.unidad;
  const mejor = m.barras.reduce((a, b) => (b.total > a.total ? b : a), m.barras[0]);
  const datos = [
    { t: `Promedio por ${unidad}`, v: n(Math.round(m.total / Math.max(1, m.barras.length))), d: 'visitas' },
    mejor && mejor.total > 0 && { t: `${unidad === 'semana' ? 'La' : 'El'} ${unidad} con más visitas`, v: n(mejor.total), d: mejor.larga },
  ].filter(Boolean) as { t: string; v: string; d: string }[];

  // las medidas nuevas se comparan con lo que se contó a la vez que ellas, no con todas las visitas
  const p = m.por, ya = medidas(p), atras = m.antes ? medidas(m.antes.por) : null;
  const segura = <T,>(v: T | null, base: number) => (base >= MINIMO ? v : null);
  const comportamiento = [
    {
      titulo: 'Tiempo promedio', valor: segura(ya.tiempo === null ? null : durar(ya.tiempo), ya.veces), detalle: 'en cada página que abren',
      antes: atras && comparar(ya.tiempo, atras.tiempo, atras.veces, (d) => durar(d), 3),
      significa: 'Cuánto tiempo, en promedio, estuvo la página a la vista. Si nadie la mueve en minuto y medio deja de contar, para no sumar pestañas olvidadas.',
    },
    {
      titulo: 'Llegan al final', valor: segura(ya.final === null ? null : `${ya.final} %`, ya.inicio), detalle: 'de quienes abren Inicio',
      antes: atras && comparar(ya.final, atras.final, atras.inicio, (d) => `${d} ${d === 1 ? 'punto' : 'puntos'}`),
      significa: 'De cada 100 que abren Inicio, cuántos bajan hasta el pie de la página, donde están las redes y la dirección.',
    },
    {
      titulo: 'Se van sin hacer nada', valor: segura(ya.solo === null ? null : `${ya.solo} %`, ya.salidas), detalle: 'sin bajar ni tocar',
      antes: atras && comparar(ya.solo, atras.solo, atras.salidas, (d) => `${d} ${d === 1 ? 'punto' : 'puntos'}`),
      significa: 'De cada 100 que llegan, cuántos se van sin bajar ni media pantalla y sin tocar nada. Mientras más bajo, mejor.',
    },
    {
      titulo: 'Vuelven', valor: segura(ya.vuelven === null ? null : `${ya.vuelven} %`, ya.aparatos), detalle: 'ya habían entrado antes',
      antes: atras && comparar(ya.vuelven, atras.vuelven, atras.aparatos, (d) => `${d} ${d === 1 ? 'punto' : 'puntos'}`),
      significa: 'De cada 100 que llegan, cuántos ya habían entrado antes desde el mismo teléfono o computadora. Al principio casi todos cuentan como primera vez.',
    },
  ];

  // dónde se van: las partes de Inicio en su orden, y el salto más grande entre una y la siguiente
  const recorrido = NOMBRES_SECCIONES.map((valor) => ({ valor, total: de(p.seccion, valor) })).filter((x) => x.total > 0);
  let salto: { de: string; a: string; se: number } | null = null;
  for (let i = 1; i < recorrido.length; i++) {
    const a = recorrido[i - 1], b = recorrido[i], se = Math.round(((a.total - b.total) / a.total) * 100);
    if (se > 0 && (!salto || se > salto.se)) salto = { de: a.valor, a: b.valor, se };
  }
  const explicaSalto = ya.inicio >= MINIMO && salto && `La mayor salida es entre ${salto.de} y ${salto.a}: ahí se va el ${salto.se} % de los que llegaron a ${salto.de}.`;

  // el resumen en palabras: solo lo que los datos dicen con suficientes visitas
  const origenes = [...p.origen].sort((a, b) => b.total - a.total), topOrigen = origenes[0];
  // una sola frase arriba, con lo que la cifra grande no dice: por dónde llegan y si encuentran las reuniones
  const partes: string[] = [];
  if (topOrigen && suma(p.origen) >= MINIMO && topOrigen.total / suma(p.origen) >= 0.3) partes.push(topOrigen.valor === 'Directo' ? 'La mayoría entra directo o por WhatsApp' : `La mayoría llega por ${topOrigen.valor === 'Volante' ? 'los volantes' : topOrigen.valor === 'Otra web' ? 'otras webs' : topOrigen.valor}`);
  if (ya.reuniones !== null && ya.inicio >= MINIMO) partes.push(`${Math.round(ya.reuniones / 10)} de cada 10 llegan a Reuniones`);
  const resumen = partes.length ? `${partes[0]}${partes[1] ? `, y ${partes[1]}` : ''}.` : null;

  // cómo le fue a cada actividad: las que se vieron o tuvieron sus días en el período
  const desdeVentana = mas(m.inicio, -entre(m.inicio, m.fin)), contamos = (d: string) => !m.desde || d >= m.desde;
  const actividades = (contenido.actividades ?? []).map((a) => {
    const clave = nombreCorto(a.nombre), abrieron = de(p.actividad, clave), volantes = de(p.volante, clave);
    const ini = a.inicio, finA = finDe(a) < hoy ? finDe(a) : hoy, empezo = ini <= hoy, enPeriodo = ini <= m.fin && finDe(a) >= m.inicio;
    let cambio: number | null = null;
    if (empezo && enPeriodo && mas(ini, -7) >= desdeVentana && contamos(mas(ini, -7)) && finA >= ini) {
      const dur = entre(ini, finA);
      let durante = 0, antes = 0;
      for (let d = ini; d <= finA; d = mas(d, 1)) durante += m.dias[d] ?? 0;
      for (let d = mas(ini, -7); d < ini; d = mas(d, 1)) antes += m.dias[d] ?? 0;
      if (antes >= 5) cambio = Math.round(((durante / dur) / (antes / 7) - 1) * 100);
    }
    return { a, abrieron, volantes, cambio, empezo, enPeriodo };
  }).filter((x) => x.abrieron || x.volantes || x.enPeriodo);
  const conVolante = (contenido.actividades ?? []).filter((a) => finDe(a) >= hoy).map((a) => ({ nombre: a.nombre, slug: slugDe(a.nombre) })).filter((a) => a.slug);

  const tramos = TRAMOS.map(([, valor]) => ({ valor, total: de(p.tiempo, valor) })).filter((x) => x.total > 0);
  const horas: Barra[] = Array.from({ length: 24 }, (_, h) => ({ corta: h12(h), larga: `De ${h12(h)} a ${h12((h + 1) % 24)}`, total: de(p.hora, String(h)) }));
  const pais = new Intl.DisplayNames(['es'], { type: 'region' });
  const paises = p.pais.map((x) => ({ valor: pais.of(x.valor) ?? x.valor, total: x.total }));
  const semana = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ valor: DIAS[d], total: m.semana[d] })).filter(() => m.total > 0);
  const vuelve = [PRIMERA, VUELVE].map((valor) => ({ valor, total: de(p.vuelve, valor) })).filter((x) => x.total > 0);
  const volantes = p.volante.map((x) => ({ ...x, valor: x.valor === VOLANTE_GENERAL ? 'Volante general' : x.valor }));
  const vacioNuevo = 'Todavía no hay datos en este período.';
  const consulta = propio ? `desde=${m.inicio}&hasta=${m.fin}` : `dias=${rango ?? '30'}`;

  return (
    <>
      <Cabeza titulo="Métricas" meta={propio ? `Del ${fechaLarga(m.inicio)} al ${fechaLarga(m.fin)}` : undefined}>{periodos}</Cabeza>
      <div className="bento">
        {resumen && <div className="b resumen"><p>{resumen}</p></div>}
        <div className="b cifra">
          <b>{n(m.total)}</b>
          <p>{m.total === 1 ? 'visita' : 'visitas'} {enPeriodo}</p>
          {m.cambio !== null && <p className={m.cambio > 0 ? 'sube' : m.cambio < 0 ? 'baja' : undefined}>{m.cambio === 0 ? 'Igual que en el período anterior' : `${m.cambio > 0 ? '↑' : '↓'} ${n(Math.abs(m.cambio))} % ${m.cambio > 0 ? 'más' : 'menos'} que en el período anterior`}</p>}
          {m.desde && <p>Se cuentan desde el {fechaLarga(m.desde)}.</p>}
        </div>
        {datos.map((x) => <div key={x.t} className="b dato"><span>{x.t}</span><b>{x.v}</b><small>{x.d}</small></div>)}
        {(ya.veces || ya.inicio || ya.salidas || ya.aparatos) > 0 && comportamiento.map((x) => <Dato key={x.titulo} {...x} />)}
        <Grafico barras={m.barras} titulo={`Visitas por ${unidad}`} que="Cada visita es alguien que entra a la web desde fuera. Se guardan solo sumas por día, sin datos de las personas. No se cuentan los teléfonos ni las computadoras donde alguien del equipo abrió el panel, aunque luego cierre la sesión." />
        <Lista titulo="Dónde se van" filas={recorrido} base={ya.inicio} fijo marca={explicaSalto && salto ? salto.a : undefined} vacio={vacioNuevo} que={`De cada 100 que abren Inicio, cuántos llegan a cada parte. Final es el pie de la página.${explicaSalto ? ` ${explicaSalto}` : ''}`} />
        <Lista titulo="Cuánto se quedan" filas={tramos} base={ya.veces} fijo vacio={vacioNuevo} que="Cuenta solo el tiempo con la página a la vista. Si nadie la mueve en minuto y medio, deja de contar." />
        <Lista titulo="Desde dónde llegan" filas={p.origen} vacio="Todavía no hay visitas." que="Directo es quien escribe la dirección o abre un enlace que no dice de dónde viene, como casi siempre pasa en WhatsApp. Volante es quien usa un código de los volantes." />
        {actividades.length > 0 && (
          <section className="b actividades-m">
            <Titulo texto="Actividades" que="Vistas: visitas que llegaron a la parte de Actividades con ella en pantalla, o la pasaron en el carrusel. Por volante: visitas que entraron por su código. Cambio: visitas por día durante sus días, frente a la semana antes." />
            <ul>{actividades.map(({ a, abrieron, volantes: v, cambio, empezo }) => (
              <li key={`${a.nombre} ${a.inicio}`}>
                <div className="act-cabeza"><b>{a.nombre}</b><span>{a.fin && a.fin !== a.inicio ? `${corto(a.inicio)} al ${corto(a.fin)}` : corto(a.inicio)}</span></div>
                <dl className="tres">
                  <div><dt>Vistas</dt><dd>{n(abrieron)}</dd></div>
                  <div><dt>Por volante</dt><dd>{n(v)}</dd></div>
                  <div><dt>Cambio</dt><dd>{cambio !== null ? `${cambio > 0 ? '+' : ''}${n(cambio)} %` : empezo ? 'Sin datos' : 'Aún no'}</dd></div>
                </dl>
              </li>
            ))}</ul>
          </section>
        )}
        <Lista titulo="Qué tocan" filas={p.accion} vacio="Nadie ha tocado un botón o enlace en este período." />
        <Lista titulo="Ministerios que abren" filas={p.ministerio} vacio="Nadie ha abierto un ministerio en este período." />
        <Lista titulo="Páginas" filas={p.pagina.map((x) => ({ ...x, valor: PAGINAS[x.valor] ?? x.valor }))} vacio="Todavía no hay visitas." />
        {suma(p.hora) ? (
          <Grafico barras={horas} titulo="A qué hora entran" fila="Hora" orden={false} que="Hora de República Dominicana, a la que llegó cada visita." />
        ) : (
          <figure className="b grafico"><figcaption>A qué hora entran</figcaption><p className="ayuda">{vacioNuevo}</p></figure>
        )}
        <Lista titulo="Qué días entran" filas={semana} fijo vacio="Todavía no hay visitas." />
        <Lista titulo="Desde qué país" filas={paises} vacio={vacioNuevo} />
        <Lista titulo="Primera vez o vuelven" filas={vuelve} base={ya.aparatos} fijo vacio={vacioNuevo} que="Se sabe por una marca en el teléfono, sin nombre ni número. Quien borra los datos del navegador o entra desde otra app cuenta como primera vez." />
        <Lista titulo="Con qué entran" filas={p.visita} vacio="Todavía no hay visitas." />
        <section className="b medida volante">
          <Titulo texto="Volantes" que="Pon el código o el enlace en el volante. Quien entre por ahí sale aquí y como Volante en Desde dónde llegan. Cada actividad tiene el suyo, para saber cuál funcionó." />
          {volantes.length > 0 ? (
            <ul>{volantes.map((x) => <li key={x.valor}><span>{x.valor}</span><b>{n(x.total)}</b></li>)}</ul>
          ) : <p className="ayuda">Nadie ha entrado por un volante en este período.</p>}
          <QrVolante base={`${SITIO}${VOLANTE}`} actividades={conVolante} />
        </section>
      </div>
      <p className="nota">Toca un título o una cifra para saber qué significa. <a href={`/panel/metricas/datos?${consulta}`} download>Descargar los datos</a></p>
      {!m.completa && <p className="nota">Falta la migración 20261225210000_metricas_panel.sql para otras fechas y comparaciones.</p>}
    </>
  );
}
