import { z } from 'zod';
import { leerPublicado } from '@/contenido';
import { CON_ALGO, corto, NOMBRES_SECCIONES, PRIMERA, SIN_NADA, slugDe, TOQUES, tramoDe, VOLANTE_GENERAL, VUELVE } from '@/contenido/medidas';
import { NOMBRES_REDES } from '@/contenido/redes';
import { EQUIPO } from '@/servidor/cookies';
import { clienteServidor } from '@/servidor/supabase';

const esquema = z.object({
  pagina: z.enum(['/', '/fe']).optional(),
  llega: z.boolean().optional(),
  desde: z.string().max(300).optional(),
  /** Si este aparato ya había entrado antes. Solo se manda al llegar. */
  vuelve: z.boolean().optional(),
  ministerio: z.string().max(40).optional(),
  /** La actividad que se ve en el carrusel, cuando alguien llega a esa parte. */
  actividad: z.string().max(60).optional(),
  /** De qué volante viene: el final de /volante/…, vacío si es el general. */
  volante: z.string().max(60).optional(),
  accion: z.enum(['Cómo llegar', ...NOMBRES_REDES, ...TOQUES]).optional(),
  secciones: z.array(z.enum(NOMBRES_SECCIONES)).max(NOMBRES_SECCIONES.length).optional(),
  /** Segundos con la página a la vista desde el último aviso. */
  segundos: z.number().int().min(0).max(1800).optional(),
  /** El primer aviso al salir: con él se cuenta el tramo de tiempo y, en la página por la que llegó, si hizo algo. */
  cierre: z.boolean().optional(),
  nada: z.boolean().optional(),
});

const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|lighthouse|headless|monitor|curl|wget|python/i;
const ORIGENES: [string, RegExp][] = [
  ['Instagram', /instagram/i],
  ['WhatsApp', /whatsapp|wa\.me|\bwl\.co/i],
  ['Facebook', /facebook|\bfb\.|FBA[NV]\//i],
  ['YouTube', /youtu\.?be/i],
  ['Google', /google/i],
  ['Otro buscador', /bing\.|duckduckgo|yahoo|ecosia/i],
];
/** Lo que ya contaba la web antes de las medidas nuevas: si la base todavía no las tiene, se guarda esto solo. */
const DE_ANTES = new Set(['visita', 'origen', 'pagina', 'ministerio', 'accion']);
/** Las de la migración 20261225160000: si falta la de 20261225210000, se guardan estas también. */
const DE_PR73 = new Set([...DE_ANTES, 'seccion', 'tiempo', 'segundos', 'salida', 'hora', 'pais', 'vuelve']);
const hora = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Santo_Domingo', hour: 'numeric', hourCycle: 'h23' });

/** Cuenta una visita, sin guardar quién fue. Siempre responde igual: la web no depende de esto. */
export async function POST(pedido: Request) {
  const nada = new Response(null, { status: 204 });
  const cabeza = pedido.headers, navegador = cabeza.get('user-agent') ?? '';
  // las vistas previas comparten la base con la web real
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return nada;
  if (cabeza.get('origin') !== null && new URL(cabeza.get('origin')!, 'http://x').host !== cabeza.get('host')) return nada;
  if ((cabeza.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin') return nada;
  if (!navegador || ROBOT.test(navegador)) return nada;
  // el equipo no se cuenta a sí mismo: ni con la sesión abierta, ni desde un aparato donde alguna vez abrió el panel
  const galletas = cabeza.get('cookie') ?? '';
  if (/(^|; )sb-[^=]*auth-token/.test(galletas) || new RegExp(`(^|; )${EQUIPO}=`).test(galletas)) return nada;

  try {
    const texto = await pedido.text();
    const leido = texto.length < 1000 ? esquema.safeParse(JSON.parse(texto)) : null;
    if (!leido?.success) return nada;
    const d = leido.data, eventos: [string, string, number?][] = [];
    if (d.pagina) eventos.push(['pagina', d.pagina]);
    if (d.pagina && d.llega) {
      const desde = d.desde ?? '', app = /Instagram|FBA[NV]\//.exec(navegador)?.[0] ?? '';
      const pista = `${app} ${desde}`;
      eventos.push(['visita', /iPad|Tablet|Android(?!.*Mobile)/i.test(navegador) ? 'Tableta' : /Mobi|iPhone/i.test(navegador) ? 'Celular' : 'Computadora']);
      // los volantes llevan ?utm_source=volante, por la dirección corta /volante
      const volante = /^volante\b/i.test(desde);
      eventos.push(['origen', volante ? 'Volante' : ORIGENES.find(([, r]) => r.test(pista))?.[0] ?? (desde ? 'Otra web' : 'Directo')]);
      if (volante) {
        const de = d.volante && (await leerPublicado()).actividades?.find((a) => slugDe(a.nombre) === d.volante);
        eventos.push(['volante', de ? corto(de.nombre) : VOLANTE_GENERAL]);
      }
      eventos.push(['hora', String(+hora.format(new Date()))]);
      // Vercel dice el país por la conexión; solo se guarda el código del país, nunca la dirección
      const pais = cabeza.get('x-vercel-ip-country') ?? '';
      if (/^[A-Z]{2}$/.test(pais)) eventos.push(['pais', pais]);
      if (d.vuelve !== undefined) eventos.push(['vuelve', d.vuelve ? VUELVE : PRIMERA]);
    }
    if (d.accion) eventos.push(['accion', d.accion]);
    if (d.ministerio && (await leerPublicado()).ministerios.some((m) => m.nombre === d.ministerio)) eventos.push(['ministerio', d.ministerio]);
    if (d.actividad && (await leerPublicado()).actividades?.some((a) => a.nombre === d.actividad)) eventos.push(['actividad', corto(d.actividad)]);
    for (const s of new Set(d.secciones)) eventos.push(['seccion', s]);
    if (d.segundos) eventos.push(['segundos', 'total', d.segundos]);
    if (d.cierre && d.segundos !== undefined) {
      eventos.push(['tiempo', tramoDe(d.segundos)]);
      // solo en la página por la que llegó: si se fue sin bajar ni tocar nada
      if (d.nada !== undefined) eventos.push(['salida', d.nada ? SIN_NADA : CON_ALGO]);
    }
    if (!eventos.length) return nada;
    const base = clienteServidor();
    let { error } = (await base?.rpc('contar', { p_eventos: eventos })) ?? {};
    // 23514: la base todavía no conoce las medidas nuevas (falta su migración); se guarda lo que sí conoce
    for (const conocidas of [DE_PR73, DE_ANTES]) {
      if (error?.code !== '23514') break;
      const antes = eventos.filter(([tipo]) => conocidas.has(tipo));
      ({ error } = antes.length ? ((await base?.rpc('contar', { p_eventos: antes })) ?? {}) : { error: null });
    }
    if (error) console.warn('No se contó la visita:', error.code);
  } catch {}
  return nada;
}
