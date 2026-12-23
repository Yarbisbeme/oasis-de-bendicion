import { esquemaPedido, type Trozo } from '@/contenido/asistente';
import { esquemaCharla } from '@/contenido/charla';
import { esquemaRetoque } from '@/contenido/retoques';
import { escribir, preparar } from '@/servidor/asistente';
import { conPermiso } from '@/servidor/sesion';

/** Alcanza para probar todos los modelos si los primeros no responden. El reparto está en servidor/asistente.ts. */
export const maxDuration = 120;

/** Safari no enseña nada hasta recibir 1024 bytes: un renglón en blanco los completa. */
const RELLENO = ' '.repeat(1024) + '\n';

/** Es una ruta y no una acción para que el texto llegue mientras se escribe, y sin hacer esperar a las acciones del panel. */
export async function POST(pedido: Request) {
  const no = (error: string, status: number) => Response.json({ fin: { ok: false, error } } satisfies Trozo, { status });
  if (!(await conPermiso('editor'))) return no('Tu sesión terminó o no tienes permiso. Entra otra vez.', 403);
  const cuerpo: unknown = await pedido.json().catch(() => null);
  // del Asistente o «Ayúdame a escribir», de un texto del panel (contenido/retoques.ts) o de la conversación al lado (contenido/charla.ts)
  const tiene = (k: string) => !!cuerpo && typeof cuerpo === 'object' && k in cuerpo;
  const leido = (tiene('charla') ? esquemaCharla : tiene('retoque') ? esquemaRetoque : esquemaPedido).safeParse(cuerpo);
  if (!leido.success) return no(leido.error.issues[0].message, 400);

  const listo = await preparar(leido.data).catch(() => ({ error: 'No se pudo leer lo publicado en la web. Inténtalo otra vez.' }));
  if ('error' in listo) return no(listo.error, 503);

  const seFue = new AbortController(), letras = new TextEncoder();
  const trozos = escribir(listo, AbortSignal.any([pedido.signal, seFue.signal]));
  return new Response(new ReadableStream({
    start: (c) => c.enqueue(letras.encode(RELLENO)),
    async pull(c) {
      try {
        const { value, done } = await trozos.next();
        if (seFue.signal.aborted) return;
        if (done) c.close(); else c.enqueue(letras.encode(`${JSON.stringify(value)}\n`));
      } catch (e) {
        if (seFue.signal.aborted) return;
        console.error('Asistente:', e instanceof Error ? e.name : 'desconocido');
        c.enqueue(letras.encode(`${JSON.stringify({ fin: { ok: false, error: 'No se pudo escribir el texto. Inténtalo otra vez.' } } satisfies Trozo)}\n`));
        c.close();
      }
    },
    cancel: () => seFue.abort(),
  }), { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'private, no-store, no-transform' } });
}
