import 'server-only';

/* Lo que comparten Instagram y Facebook: los dos se publican con la API de Meta. El permiso nunca va en los registros. */

// la dirección solo se cambia en las pruebas, para no publicar de verdad
export const API = process.env.INSTAGRAM_API ?? 'https://graph.facebook.com';
const VERSION = 'v27.0', DIA = 86400000;

/** codigo 0: Meta no dijo qué pasó. */
export class ErrorMeta extends Error {
  constructor(readonly codigo: number, readonly sub = 0) { super(`Meta respondió con el error ${codigo}/${sub}.`); }
}

export async function leerRespuesta<T>(r: Response): Promise<T> {
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok || !cuerpo || cuerpo.error) throw new ErrorMeta(Number(cuerpo?.error?.code ?? 0), Number(cuerpo?.error?.error_subcode ?? 0));
  return cuerpo;
}

export async function pedir<T>(ruta: string, token: string, datos?: Record<string, string>, espera = 25000): Promise<T> {
  return leerRespuesta<T>(await fetch(`${API}/${VERSION}/${ruta}`, {
    ...(datos && { method: 'POST', body: new URLSearchParams(datos) }),
    headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(espera),
  }));
}

/** Días que le quedan al permiso. null: no caduca o Meta no quiso decirlo. */
export const quedan = (token: string) => pedir<{ data: { expires_at?: number } }>(`debug_token?input_token=${encodeURIComponent(token)}`, token, undefined, 6000)
  .then(({ data }) => (data.expires_at ? Math.max(0, Math.floor((data.expires_at * 1000 - Date.now()) / DIA)) : null), () => null);

const AVISAR_A = 14;
export const avisoVence = (red: string, dias: number | null) => (dias !== null && dias < AVISAR_A
  ? `El permiso de ${red} vence ${dias ? `en ${dias} ${dias === 1 ? 'día' : 'días'}` : 'hoy'}. Hay que generar uno nuevo en Meta y ponerlo en Vercel.` : null);

export const anotar = (red: string, que: string, e: unknown) => console.error(`${red}, ${que}:`, e instanceof ErrorMeta ? e.message : e instanceof Error ? e.name : 'desconocido');
