import { leerMetricas, RANGOS, type Pedido, type Rango } from '@/servidor/metricas';

const NOMBRES: Record<string, string> = {
  visita: 'Con qué entran', origen: 'Desde dónde llegan', pagina: 'Páginas', ministerio: 'Ministerios que abren', accion: 'Qué tocan',
  seccion: 'Hasta dónde bajan', tiempo: 'Cuánto se quedan', segundos: 'Segundos en total', salida: 'Al irse', hora: 'Hora de llegada',
  pais: 'País', vuelve: 'Primera vez o vuelven', actividad: 'Actividades vistas', volante: 'Volantes',
};
// lo que empieza como una fórmula se escribe como texto, para que la hoja no lo ejecute
const celda = (v: string | number) => `"${String(v).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

/** Los datos del período en una hoja de cálculo (CSV): las visitas de cada día y cada suma. */
export async function GET(pedido: Request) {
  const q = new URL(pedido.url).searchParams, dias = q.get('dias'), desde = q.get('desde'), hasta = q.get('hasta');
  const p: Pedido = desde && hasta ? { desde, hasta } : { rango: dias && Object.hasOwn(RANGOS, dias) ? (dias as Rango) : '30' };
  let m;
  try { m = await leerMetricas(p); } catch { return new Response('Sin permiso.', { status: 403 }); }
  if (!m) return new Response('Las métricas no están instaladas.', { status: 404 });
  const filas: (string | number)[][] = [['Qué', 'Valor', 'Total']];
  for (let d = m.inicio; d <= m.fin; d = new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10)) filas.push(['Visitas del día', d, m.dias[d] ?? 0]);
  for (const [tipo, lista] of Object.entries(m.por)) for (const x of lista) filas.push([NOMBRES[tipo] ?? tipo, x.valor, x.total]);
  // con BOM, para que Excel lea bien los acentos
  const csv = '\ufeff' + filas.map((f) => f.map(celda).join(',')).join('\r\n');
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="metricas-${m.inicio}-al-${m.fin}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
