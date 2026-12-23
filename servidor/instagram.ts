import 'server-only';
import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { esArchivoPropio } from '@/contenido/esquema';
import { esVideoIG, MAX_ALT, MAX_FOTOS, problema, type MedioIG } from '@/contenido/instagram';
import { conPermiso } from './sesion';
import { clienteServidor, clienteSesion } from './supabase';

/* Instagram publica en dos pasos: primero descarga los archivos en un "contenedor" y después lo publica.
   Un contenedor solo sirve una vez, así que repetir el segundo paso nunca duplica la publicación.
   El permiso dura 60 días; la tarea diaria lo renueva mucho antes. Nunca se escribe en los registros. */

// la dirección solo se cambia en las pruebas, para no publicar de verdad
const API = process.env.INSTAGRAM_API ?? 'https://graph.instagram.com', VERSION = 'v27.0';
const DIA = 86400000, RENOVAR_A = 50 * DIA, AVISAR_A = 10 * DIA;
/** Si en este tiempo no quedó anotado el contenedor, el envío se cortó antes de llegar a Instagram. */
const CORTADO = 3 * 60000;

class ErrorIG extends Error {
  constructor(readonly codigo: number, readonly sub: number) { super(`Instagram respondió con el error ${codigo}/${sub}.`); }
}

async function pedir<T>(ruta: string, token: string, datos?: Record<string, string>, espera = 25000): Promise<T> {
  const url = new URL(`${API}/${ruta}`);
  if (!datos) url.searchParams.set('access_token', token);
  const r = await fetch(url, {
    ...(datos && { method: 'POST', body: new URLSearchParams({ ...datos, access_token: token }) }),
    cache: 'no-store', signal: AbortSignal.timeout(espera),
  });
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok || !cuerpo || cuerpo.error) throw new ErrorIG(Number(cuerpo?.error?.code ?? 0), Number(cuerpo?.error?.error_subcode ?? 0));
  return cuerpo;
}

const VENCIO = 'El permiso de Instagram venció o fue retirado. Hay que generar uno nuevo en Meta y ponerlo en Vercel.';
/** Lo que se le dice a la persona. undefined: no se sabe si pasó algo; conviene volver a mirar. */
function explicar(e: unknown): string | undefined {
  if (!(e instanceof ErrorIG)) return;
  const porSub: Record<number, string> = {
    2207003: 'Instagram tardó demasiado en descargar los archivos. Inténtalo otra vez.',
    2207004: 'Una foto pesa demasiado para Instagram.', 2207009: 'Instagram no acepta la forma de una de las fotos.',
    2207026: 'Instagram no acepta ese video. Prueba con otro.', 2207040: 'Hay demasiadas menciones con @.',
    2207042: 'La cuenta llegó al máximo de publicaciones de hoy. Inténtalo mañana.',
    2207050: 'Instagram tiene la cuenta limitada. Entra a la aplicación de Instagram para ver qué pide.',
    2207051: 'Instagram bloqueó la publicación porque le pareció automática. Espera unas horas.',
    2207052: 'Instagram no pudo descargar los archivos. Inténtalo otra vez.',
  };
  if (porSub[e.sub]) return porSub[e.sub];
  if (e.codigo === 190) return VENCIO;
  if (e.codigo === 10 || (e.codigo >= 200 && e.codigo < 300)) return 'El permiso de Instagram no deja publicar. Al generarlo hay que aceptar la opción de publicar contenido.';
  if (e.codigo === 9 || e.codigo === 4 || e.codigo === 17 || e.codigo === 32) return 'Instagram pidió esperar un poco. Inténtalo más tarde.';
}
const NO_SALIO = 'Instagram no pudo preparar la publicación. Inténtalo otra vez.';
const anotar = (que: string, e: unknown) => console.error(`Instagram, ${que}:`, e instanceof ErrorIG ? e.message : e instanceof Error ? e.name : 'desconocido');

/** Instagram descarga los archivos por su cuenta: tienen que estar en el almacén, y las fotos en JPG. */
const subido = (tipo: string) => z.string().max(500).refine((r) => r.startsWith('http') && r.endsWith(tipo) && esArchivoPropio(r), 'Ese archivo no se subió desde el panel.');
const poster = z.string().max(500).refine(esArchivoPropio, 'Ese archivo no es de la web.');

const esquemaMediosIG = z.array(z.union([
  z.strictObject({ foto: subido('.jpg'), alt: z.string().trim().max(MAX_ALT, `La descripción de la foto pasa de ${MAX_ALT} letras.`) }),
  z.strictObject({ video: subido('.mp4'), poster }),
])).min(1).max(MAX_FOTOS);

export const esquemaPublicacion = z.strictObject({ texto: z.string().trim().max(5000), medios: esquemaMediosIG })
  .superRefine((p, c) => { const mal = problema(p.texto, p.medios); if (mal) c.addIssue({ code: 'custom', message: mal }); });

/* ---------- permiso ---------- */

type Permiso = { token: string; semilla: string; vence: string | null; guardado: boolean };

async function permiso(db: SupabaseClient): Promise<Permiso | null> {
  const inicial = process.env.INSTAGRAM_TOKEN?.trim();
  if (!inicial) return null;
  const semilla = createHash('sha256').update(inicial).digest('hex').slice(0, 32);
  const { data } = await db.from('instagram_permiso').select('token, semilla, vence').eq('id', 1).maybeSingle();
  return data?.semilla === semilla ? { token: data.token, semilla, vence: data.vence, guardado: true } : { token: inicial, semilla, vence: null, guardado: false };
}

/** La llama la tarea diaria. Meta no renueva un permiso con menos de un día: en ese caso se intenta mañana. */
export async function renovarPermiso(db: SupabaseClient) {
  const p = await permiso(db);
  if (!p || (p.vence && Date.parse(p.vence) - Date.now() > RENOVAR_A)) return false;
  try {
    const { access_token, expires_in } = await pedir<{ access_token: string; expires_in: number }>('refresh_access_token?grant_type=ig_refresh_token', p.token);
    const { error } = await db.from('instagram_permiso').upsert({ id: 1, token: access_token, semilla: p.semilla, vence: new Date(Date.now() + expires_in * 1000).toISOString(), renovado: new Date().toISOString() });
    if (error) throw new Error('no se guardó');
    return true;
  } catch (e) { anotar('renovar el permiso', e); return false; }
}

type Cuenta = { user_id: string; username: string; profile_picture_url?: string };
const quien = (token: string, espera?: number) => pedir<Cuenta>(`${VERSION}/me?fields=user_id,username,profile_picture_url`, token, undefined, espera);

export type Conexion = { usuario: string | null; retrato: string | null; aviso: string | null; lista: boolean };

async function conexion(): Promise<Conexion> {
  const no = (aviso: string): Conexion => ({ usuario: null, retrato: null, aviso, lista: false });
  const db = clienteServidor(), p = db && (await permiso(db));
  if (!p) return no('Falta conectar la cuenta. Ya puedes preparar publicaciones; se podrán enviar cuando el permiso de Instagram esté en Vercel.');
  try {
    const c = await quien(p.token, 6000);
    const dias = p.vence ? Math.floor((Date.parse(p.vence) - Date.now()) / DIA) : null;
    return { usuario: c.username, retrato: c.profile_picture_url ?? null, lista: true, aviso: dias !== null && dias * DIA < AVISAR_A ? `El permiso de Instagram vence en ${Math.max(0, dias)} días y no se ha podido renovar solo.` : null };
  } catch (e) {
    anotar('leer la cuenta', e);
    return no(explicar(e) ?? 'Instagram no responde ahora. Vuelve a cargar la página en un momento.');
  }
}

/* ---------- publicaciones ---------- */

export type Publicacion = {
  id: number; texto: string; medios: MedioIG[]; estado: 'pendiente' | 'enviando' | 'publicada'; revision: number;
  enlace: string | null; publicado: string | null; fallo: string | null; autor: string; mia: boolean;
};

/** Para la página del panel. null: falta instalar sus tablas en la base de datos. */
export async function leerInstagram() {
  const yo = await conPermiso('editor');
  if (!yo) throw new Error('Sin permiso.');
  const db = await clienteSesion();
  const campos = 'id, texto, medios, estado, revision, enlace, publicado, fallo, creado_por, perfiles(nombre)';
  const [abiertas, hechas, cuenta] = await Promise.all([
    db.from('instagram').select(campos).neq('estado', 'publicada').order('id', { ascending: false }),
    db.from('instagram').select(campos).eq('estado', 'publicada').order('publicado', { ascending: false }).limit(12),
    conexion(),
  ]);
  if (abiertas.error?.code === 'PGRST205') return null;
  if (abiertas.error || hechas.error) throw new Error('No se pudieron leer las publicaciones.');
  const limpiar = (filas: typeof abiertas.data) => filas.flatMap((f): Publicacion[] => {
    const medios = esquemaMediosIG.safeParse(f.medios);
    return medios.success ? [{ id: f.id, texto: f.texto, medios: medios.data, estado: f.estado, revision: f.revision, enlace: f.enlace, publicado: f.publicado, fallo: f.fallo, mia: f.creado_por === yo.id, autor: (f.perfiles as unknown as { nombre: string } | null)?.nombre ?? 'Alguien del equipo' }] : [];
  });
  return { cuenta, abiertas: limpiar(abiertas.data), publicadas: limpiar(hechas.data) };
}

const soltar = (db: SupabaseClient, id: number, fallo: string) =>
  db.from('instagram').update({ estado: 'pendiente', contenedor: null, fallo }).eq('id', id).eq('estado', 'enviando');

const crear = async (cuenta: string, token: string, datos: Record<string, string>) => (await pedir<{ id: string }>(`${VERSION}/${cuenta}/media`, token, datos)).id;

async function preparar(cuenta: string, token: string, texto: string, medios: MedioIG[]) {
  const [uno] = medios;
  if (esVideoIG(uno)) return crear(cuenta, token, { media_type: 'REELS', video_url: uno.video, caption: texto, share_to_feed: 'true' });
  const foto = (m: MedioIG) => ('foto' in m ? { image_url: m.foto, ...(m.alt && { alt_text: m.alt }) } : null)!;
  if (medios.length === 1) return crear(cuenta, token, { ...foto(uno), caption: texto });
  const hijos = await Promise.all(medios.map((m) => crear(cuenta, token, { ...foto(m), is_carousel_item: 'true' })));
  return crear(cuenta, token, { media_type: 'CAROUSEL', children: hijos.join(','), caption: texto });
}

/** Primer paso. Solo una persona puede empezarlo, y solo con la revisión que tenía delante. */
export async function enviar(id: number, revision: number): Promise<string | null> {
  const db = clienteServidor(), p = db && (await permiso(db));
  if (!db || !p) return 'Falta conectar la cuenta de Instagram.';
  const { data, error } = await db.from('instagram').update({ estado: 'enviando', enviado: new Date().toISOString(), contenedor: null, fallo: null })
    .eq('id', id).eq('estado', 'pendiente').eq('revision', revision).select('texto, medios');
  if (error) return 'No se pudo empezar. Revisa tu conexión.';
  if (!data.length) return 'Alguien la cambió o ya la está publicando. Vuelve a cargar la página.';
  try {
    const { user_id } = await quien(p.token);
    const contenedor = await preparar(user_id, p.token, data[0].texto, esquemaMediosIG.parse(data[0].medios));
    const { error: mal } = await db.from('instagram').update({ contenedor }).eq('id', id);
    if (mal) throw new Error('no se guardó');
    return null;
  } catch (e) {
    // todavía no se ha publicado nada: se puede intentar de nuevo sin riesgo
    anotar('preparar', e);
    const motivo = explicar(e) ?? NO_SALIO;
    await soltar(db, id, motivo);
    return motivo;
  }
}

/** Segundo paso. Se llama varias veces hasta que devuelve true: publicada o devuelta a pendiente. */
export async function seguir(id: number): Promise<boolean> {
  const db = clienteServidor(), p = db && (await permiso(db));
  if (!db || !p) return false;
  const { data: fila } = await db.from('instagram').select('estado, contenedor, enviado').eq('id', id).maybeSingle();
  if (!fila || fila.estado !== 'enviando') return true;
  if (!fila.contenedor) {
    if (Date.now() - Date.parse(fila.enviado) < CORTADO) return false;
    await soltar(db, id, 'El envío se cortó antes de llegar a Instagram. Inténtalo otra vez.');
    return true;
  }
  const estado = async () => (await pedir<{ status_code: string }>(`${VERSION}/${fila.contenedor}?fields=status_code`, p.token)).status_code;
  try {
    let como = await estado(), medio: string | null = null;
    if (como === 'FINISHED') {
      const { user_id } = await quien(p.token);
      try {
        medio = (await pedir<{ id: string }>(`${VERSION}/${user_id}/media_publish`, p.token, { creation_id: fila.contenedor })).id;
        como = 'PUBLISHED';
      } catch (e) {
        // pudo publicarse aunque la respuesta no llegara: manda lo que diga el contenedor
        anotar('publicar', e);
        como = await estado();
        const motivo = explicar(e);
        if (como !== 'PUBLISHED' && motivo) { await soltar(db, id, motivo); return true; }
      }
    }
    if (como === 'ERROR' || como === 'EXPIRED') { await soltar(db, id, NO_SALIO); return true; }
    if (como !== 'PUBLISHED') return false;
    // sin el enlace igual queda como publicada: lo importante es no enviarla otra vez
    const enlace = medio && (await pedir<{ permalink?: string }>(`${VERSION}/${medio}?fields=permalink`, p.token).then((m) => m.permalink, () => null));
    const { error } = await db.from('instagram').update({ estado: 'publicada', publicado: new Date().toISOString(), fallo: null, enlace: enlace?.startsWith('https://www.instagram.com/') ? enlace : null }).eq('id', id).eq('estado', 'enviando');
    return !error;
  } catch (e) {
    anotar('seguir', e);
    const motivo = explicar(e);
    // con el permiso vencido no se sabrá nunca más; lo demás puede ser un corte
    if (motivo === VENCIO) { await soltar(db, id, motivo); return true; }
    return false;
  }
}
