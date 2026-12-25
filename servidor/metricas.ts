import 'server-only';
import { esFecha } from '@/contenido/actividades';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

export const RANGOS = { '7': '7 días', '30': '30 días', '90': '3 meses', '365': '12 meses' } as const;
export type Rango = keyof typeof RANGOS;
/** Una barra del gráfico: desde y hasta son sus días, los dos incluidos. */
export type Barra = { corta: string; larga: string; total: number; desde: string; hasta: string };
export type Fila = { valor: string; total: number };
const TIPOS = ['visita', 'origen', 'pagina', 'ministerio', 'accion', 'seccion', 'tiempo', 'segundos', 'salida', 'hora', 'pais', 'vuelve', 'actividad', 'volante'] as const;
export type Tipo = (typeof TIPOS)[number];
export type Por = Record<Tipo, Fila[]>;
/** Lo que se pide: un período de los de arriba, o dos fechas. */
export type Pedido = { rango: Rango } | { desde: string; hasta: string };

export type Metricas = {
  total: number;
  /** Cambio en porcentaje frente al período anterior, si ya se contaba entonces. */
  cambio: number | null;
  /** Primer día con datos, si el período empieza antes de que se contara. */
  desde: string | null;
  inicio: string;
  fin: string;
  /** Cómo se agrupan las barras. */
  unidad: 'día' | 'semana' | 'mes';
  barras: Barra[];
  por: Por;
  /** Visitas de cada día de la semana en el período, de domingo (0) a sábado. */
  semana: number[];
  /** El período anterior, del mismo largo, para comparar. null si todavía no se contaba entonces o la base no lo permite. */
  antes: { total: number; por: Por } | null;
  /** Visitas por día en el período y en el anterior: para ver cómo le fue a cada actividad. */
  dias: Record<string, number>;
  /** Si la base ya tiene la actualización de esta página (fechas propias y comparaciones). */
  completa: boolean;
};

const DIA = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const mas = (dia: string, n: number) => iso(new Date(Date.parse(dia) + n * DIA));
/** Cuántos días hay de a hasta b, los dos incluidos. */
export const entre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DIA) + 1;
const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat('es-DO', { ...o, timeZone: 'UTC' }); return (d: string) => x.format(new Date(d)); };
export const corto = f({ day: 'numeric', month: 'short' });
const largo = f({ weekday: 'long', day: 'numeric', month: 'long' });
export const semanaCorta = f({ weekday: 'short' });
const semana = semanaCorta, mes = f({ month: 'short' }), mesLargo = f({ month: 'long', year: 'numeric' });
export const hoyEnRD = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());

type Datos = { primero: string | null; dias: Record<string, number>; totales: { tipo: string; valor: string; total: number }[]; anterior?: number };
const porDe = (totales: Datos['totales']) => {
  const por = Object.fromEntries(TIPOS.map((t) => [t, [] as Fila[]])) as Por;
  for (const { tipo, valor, total } of totales) por[tipo as Tipo]?.push({ valor, total });
  return por;
};

/** Las dos fechas de un pedido. Unas fechas que no sirven vuelven a los últimos 30 días. */
export function fechasDe(p: Pedido, hoy = hoyEnRD()): { inicio: string; fin: string; rango: Rango | null } {
  if ('desde' in p) {
    const fin = esFecha(p.hasta) && p.hasta <= hoy ? p.hasta : hoy;
    if (esFecha(p.desde) && p.desde <= fin && entre(p.desde, fin) <= 731) return { inicio: p.desde, fin, rango: null };
    return fechasDe({ rango: '30' }, hoy);
  }
  // 3 meses son 13 semanas completas; 12 meses empiezan el día 1
  const inicio = p.rango === '365' ? iso(new Date(Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7) - 12, 1))) : mas(hoy, 1 - (p.rango === '90' ? 91 : +p.rango));
  return { inicio, fin: hoy, rango: p.rango };
}

/** null: falta instalar la tabla de visitas en la base de datos. */
export async function leerMetricas(pedido: Pedido): Promise<Metricas | null> {
  if (!(await conPermiso('editor'))) throw new Error('Sin permiso.');
  const hoy = hoyEnRD();
  let { inicio, fin, rango } = fechasDe(pedido, hoy);
  const base = await clienteSesion();
  const leer = (desde: string, hasta: string) => base.rpc('metricas_entre', { p_desde: desde, p_hasta: hasta });

  let largoDias = entre(inicio, fin), actual: Datos, previo: Datos | null = null, completa = true;
  const [a, b] = await Promise.all([leer(inicio, fin), leer(mas(inicio, -largoDias), mas(inicio, -1))]);
  if (a.error?.code === 'PGRST202') {
    // sin la migración de esta página solo se ve hasta hoy, como antes
    completa = false;
    if (fin !== hoy) ({ inicio, fin, rango } = fechasDe({ rango: '30' }, hoy));
    largoDias = entre(inicio, fin);
    const viejo = await base.rpc('metricas', { p_desde: inicio });
    if (viejo.error?.code === 'PGRST202') return null;
    if (viejo.error) throw new Error('No se pudieron leer las métricas.');
    actual = viejo.data;
  } else if (a.error || b.error) throw new Error('No se pudieron leer las métricas.');
  else { actual = a.data; previo = b.data; }

  const dias = actual.dias, barras: Barra[] = [];
  const suma = (x: string, y: string) => { let t = 0; for (let d = x; d <= y; d = mas(d, 1)) t += dias[d] ?? 0; return t; };
  const unidad: Metricas['unidad'] = rango === '365' || (!rango && largoDias > 120) ? 'mes' : rango === '90' || (!rango && largoDias > 31) ? 'semana' : 'día';
  for (let d = inicio; d <= fin;) {
    if (unidad === 'mes') {
      const sigue = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)));
      const ult = mas(sigue, -1) > fin ? fin : mas(sigue, -1);
      barras.push({ corta: mes(d), larga: mesLargo(d), total: suma(d, ult), desde: d, hasta: ult });
      d = sigue;
    } else if (unidad === 'semana') {
      const ult = mas(d, 6) > fin ? fin : mas(d, 6);
      barras.push({ corta: corto(d), larga: `${corto(d)} al ${corto(ult)}`, total: suma(d, ult), desde: d, hasta: ult });
      d = mas(d, 7);
    } else {
      barras.push({ corta: largoDias <= 7 ? semana(d) : corto(d), larga: largo(d), total: dias[d] ?? 0, desde: d, hasta: d });
      d = mas(d, 1);
    }
  }
  const total = barras.reduce((t, x) => t + x.total, 0);
  const totalAntes = previo ? Object.values(previo.dias).reduce((t, n) => t + n, 0) : (actual.anterior ?? 0);
  const comparable = !!actual.primero && actual.primero <= mas(inicio, -largoDias) && totalAntes > 0;
  const dSemana = [0, 0, 0, 0, 0, 0, 0];
  for (const [d, n] of Object.entries(dias)) if (d >= inicio && d <= fin) dSemana[new Date(d).getUTCDay()] += n;
  return {
    total, cambio: comparable ? Math.round((total / totalAntes - 1) * 100) : null,
    desde: actual.primero && actual.primero > inicio ? actual.primero : null,
    inicio, fin, unidad, barras, por: porDe(actual.totales), semana: dSemana,
    antes: previo && totalAntes > 0 ? { total: totalAntes, por: porDe(previo.totales) } : null,
    dias: { ...(previo?.dias ?? {}), ...dias }, completa,
  };
}

export const fechaLarga = f({ day: 'numeric', month: 'long', year: 'numeric' });
