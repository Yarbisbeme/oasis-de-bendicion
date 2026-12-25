import 'server-only';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

export const RANGOS = { '7': '7 días', '30': '30 días', '90': '3 meses', '365': '12 meses' } as const;
export type Rango = keyof typeof RANGOS;
export type Barra = { corta: string; larga: string; total: number };
type Fila = { valor: string; total: number };
export type Metricas = {
  total: number;
  /** Cambio en porcentaje frente al período anterior, si ya se contaba entonces. */
  cambio: number | null;
  desde: string | null;
  barras: Barra[];
  por: Record<Tipo, Fila[]>;
  /** Visitas de cada día de la semana en el período, de domingo (0) a sábado. */
  semana: number[];
};
const TIPOS = ['visita', 'origen', 'pagina', 'ministerio', 'accion', 'seccion', 'tiempo', 'segundos', 'salida', 'hora', 'pais', 'vuelve'] as const;
type Tipo = (typeof TIPOS)[number];

const DIA = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const mas = (dia: string, n: number) => iso(new Date(Date.parse(dia) + n * DIA));
const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat('es-DO', { ...o, timeZone: 'UTC' }); return (d: string) => x.format(new Date(d)); };
const corto = f({ day: 'numeric', month: 'short' }), largo = f({ weekday: 'long', day: 'numeric', month: 'long' });
const semana = f({ weekday: 'short' }), mes = f({ month: 'short' }), mesLargo = f({ month: 'long', year: 'numeric' });

/** null: falta instalar la tabla de visitas en la base de datos. */
export async function leerMetricas(rango: Rango): Promise<Metricas | null> {
  if (!(await conPermiso('editor'))) throw new Error('Sin permiso.');
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());
  // 3 meses son 13 semanas completas; 12 meses empiezan el día 1
  const desde = rango === '365' ? iso(new Date(Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7) - 12, 1))) : mas(hoy, 1 - (rango === '90' ? 91 : +rango));
  const { data, error } = await (await clienteSesion()).rpc('metricas', { p_desde: desde });
  if (error?.code === 'PGRST202') return null;
  if (error) throw new Error('No se pudieron leer las métricas.');

  const dias = data.dias as Record<string, number>, barras: Barra[] = [];
  const suma = (a: string, b: string) => { let t = 0; for (let d = a; d <= b; d = mas(d, 1)) t += dias[d] ?? 0; return t; };
  for (let d = desde; d <= hoy;) {
    if (rango === '365') {
      const sigue = iso(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)));
      barras.push({ corta: mes(d), larga: mesLargo(d), total: suma(d, mas(sigue, -1)) });
      d = sigue;
    } else if (rango === '90') {
      barras.push({ corta: corto(d), larga: `${corto(d)} al ${corto(mas(d, 6))}`, total: suma(d, mas(d, 6)) });
      d = mas(d, 7);
    } else {
      barras.push({ corta: rango === '7' ? semana(d) : corto(d), larga: largo(d), total: dias[d] ?? 0 });
      d = mas(d, 1);
    }
  }
  const total = barras.reduce((t, b) => t + b.total, 0), largoDias = Math.round((Date.parse(hoy) - Date.parse(desde)) / DIA) + 1;
  const comparable = data.primero && data.primero <= mas(desde, -largoDias) && data.anterior > 0;
  const por = Object.fromEntries(TIPOS.map((t) => [t, [] as Fila[]])) as Metricas['por'];
  for (const { tipo, valor, total: n } of data.totales) por[tipo as Tipo]?.push({ valor, total: n });
  const dSemana = [0, 0, 0, 0, 0, 0, 0];
  for (const [d, n] of Object.entries(dias)) if (d >= desde) dSemana[new Date(d).getUTCDay()] += n;
  return { total, cambio: comparable ? Math.round((total / data.anterior - 1) * 100) : null, desde: data.primero && data.primero > desde ? data.primero : null, barras, por, semana: dSemana };
}

export const fechaLarga = f({ day: 'numeric', month: 'long', year: 'numeric' });
