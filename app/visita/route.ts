import { z } from 'zod';
import { leerPublicado } from '@/contenido';
import { NOMBRES_REDES } from '@/contenido/redes';
import { clienteServidor } from '@/servidor/supabase';

const esquema = z.object({
  pagina: z.enum(['/', '/fe']).optional(),
  llega: z.boolean().optional(),
  desde: z.string().max(300).optional(),
  ministerio: z.string().max(40).optional(),
  accion: z.enum(['Cómo llegar', ...NOMBRES_REDES]).optional(),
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

/** Cuenta una visita, sin guardar quién fue. Siempre responde igual: la web no depende de esto. */
export async function POST(pedido: Request) {
  const nada = new Response(null, { status: 204 });
  const cabeza = pedido.headers, navegador = cabeza.get('user-agent') ?? '';
  // las vistas previas comparten la base con la web real
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return nada;
  if (cabeza.get('origin') !== null && new URL(cabeza.get('origin')!, 'http://x').host !== cabeza.get('host')) return nada;
  if ((cabeza.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin') return nada;
  if (!navegador || ROBOT.test(navegador)) return nada;
  // el equipo no se cuenta a sí mismo
  if (/(^|; )sb-[^=]*auth-token/.test(cabeza.get('cookie') ?? '')) return nada;

  try {
    const texto = await pedido.text();
    const leido = texto.length < 1000 ? esquema.safeParse(JSON.parse(texto)) : null;
    if (!leido?.success) return nada;
    const { pagina, llega, desde = '', ministerio, accion } = leido.data, eventos: [string, string][] = [];
    if (pagina) eventos.push(['pagina', pagina]);
    if (pagina && llega) {
      const app = /Instagram|FBA[NV]\//.exec(navegador)?.[0] ?? '';
      const pista = `${app} ${desde}`;
      eventos.push(['visita', /iPad|Tablet|Android(?!.*Mobile)/i.test(navegador) ? 'Tableta' : /Mobi|iPhone/i.test(navegador) ? 'Celular' : 'Computadora']);
      eventos.push(['origen', ORIGENES.find(([, r]) => r.test(pista))?.[0] ?? (desde ? 'Otra web' : 'Directo')]);
    }
    if (accion) eventos.push(['accion', accion]);
    if (ministerio && (await leerPublicado()).ministerios.some((m) => m.nombre === ministerio)) eventos.push(['ministerio', ministerio]);
    if (!eventos.length) return nada;
    const { error } = (await clienteServidor()?.rpc('contar', { p_eventos: eventos })) ?? {};
    if (error) console.warn('No se contó la visita:', error.code);
  } catch {}
  return nada;
}
