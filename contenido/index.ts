import { esquemaContenido } from './esquema';
import { contenidoInicial } from './inicial';
import type { Contenido } from './tipos';

export const ETIQUETA = 'contenido';

/** Lo último publicado. Si la base de datos no responde se lanza un error, y Next.js sigue mostrando la última página buena. */
export async function leerPublicado(): Promise<Contenido> {
  const url = process.env.SUPABASE_URL, clave = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) return contenidoInicial;
  const r = await fetch(`${url}/rest/v1/rpc/contenido_publicado`, {
    headers: { apikey: clave },
    next: { tags: [ETIQUETA], revalidate: 3600 },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`No se pudo leer el contenido (${r.status}).`);
  const datos: unknown = await r.json();
  return datos === null ? contenidoInicial : esquemaContenido.parse(datos);
}
