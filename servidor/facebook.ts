import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { esHistoria, esVideoIG, type FotoIG, type MedioIG, type VideoIG } from '@/contenido/instagram';
import { borrarDe } from './medios';
import { API, anotar, avisoVence, ErrorMeta, leerRespuesta, pedir, quedan } from './meta';

/* La página de Facebook recibe lo mismo que Instagram, después de que salió allí. Si falla, Instagram no se repite: se intenta solo aquí.
   Facebook no tiene los contenedores de Instagram, que solo sirven una vez. Por eso todo se sube sin publicar y el último paso, el único que
   publica, se anota antes de darlo. Si se corta justo ahí no se repite solo: alguien tiene que mirar la página. */

/** Más que lo que dura el servidor (300 segundos): quien la estaba enviando ya no está. */
const CORTADO = 6 * 60000;
/** Lo que se espera a que el servidor que publicó en Instagram siga con Facebook. */
const TURNO = 2 * 60000;
/** Más tarde que esto ya no sale sola: un "hoy te esperamos" al día siguiente confunde. */
const TARDE = 2 * 3600000;
/** Lo que se mira si Facebook aceptó el video. Después sigue preparándolo por su cuenta. */
const VIGILIA = 60000;

// códigos nuestros, no de Meta
const SIN_PAGINA = -1, VARIAS = -2, VIDEO_MALO = -3, SIN_CONECTAR = -4;

/** El mismo permiso de Instagram sirve si en Meta se le dio también la página. Con FACEBOOK_TOKEN van separados. */
const propio = () => process.env.FACEBOOK_TOKEN?.trim() || null;
const permiso = () => propio() ?? (process.env.INSTAGRAM_TOKEN?.trim() || null);

const VENCIO = 'El permiso de Facebook venció o fue retirado. Hay que generar uno nuevo en Meta y ponerlo en Vercel.';
/** Lo que se le dice a la persona. undefined: no se sabe qué pasó. */
function explicar(e: unknown): string | undefined {
  if (!(e instanceof ErrorMeta)) return;
  const { codigo: c } = e;
  if (c === SIN_CONECTAR) return 'Falta conectar la página de Facebook.';
  if (c === SIN_PAGINA) return 'El permiso no tiene ninguna página de Facebook donde publicar. Al generarlo en Meta hay que elegir la de la iglesia.';
  if (c === VARIAS) return 'El permiso tiene varias páginas de Facebook. En Meta, deja solo la de la iglesia.';
  if (c === VIDEO_MALO || (c >= 1363000 && c < 1364000)) return 'Facebook no aceptó ese video.';
  if (c === 190) return VENCIO;
  if (c === 10 || (c >= 200 && c < 300)) return 'El permiso de Facebook no deja publicar en la página. Al generarlo hay que aceptar esa opción.';
  if (c === 324) return 'Facebook no pudo leer una de las fotos.';
  if (c === 368) return 'Facebook bloqueó la publicación por ahora. Entra a la página para ver qué pide.';
  if (c === 506) return 'Facebook dice que esa publicación ya está en la página.';
  if ([4, 17, 32, 341, 80001].includes(c)) return 'Facebook pidió esperar un poco. Inténtalo más tarde.';
}

/* ---------- página ---------- */

type Pagina = { id: string; name: string; access_token: string; tasks?: string[] };
async function leerPagina(token: string, espera?: number): Promise<Pagina> {
  const { data } = await pedir<{ data?: Pagina[] }>('me/accounts?fields=id,name,access_token,tasks', token, undefined, espera);
  const suyas = (data ?? []).filter((p) => p.access_token && (!p.tasks || p.tasks.includes('CREATE_CONTENT')));
  if (suyas.length !== 1) throw new ErrorMeta(suyas.length ? VARIAS : SIN_PAGINA);
  return suyas[0];
}

/** El nombre de la página, si se puede publicar en ella. Solo avisa cuando está claro que querían conectarla. */
export async function conectada(): Promise<{ pagina: string | null; aviso: string | null }> {
  const token = permiso(), suyo = propio();
  if (!token) return { pagina: null, aviso: null };
  try {
    const [p, dias] = await Promise.all([leerPagina(token, 6000), suyo && quedan(suyo)]);
    return { pagina: p.name, aviso: suyo ? avisoVence('Facebook', dias as number | null) : null };
  } catch (e) {
    const avisar = suyo || (e instanceof ErrorMeta && e.codigo === VARIAS);
    if (avisar) anotar('Facebook', 'leer la página', e);
    return { pagina: null, aviso: avisar ? explicar(e) ?? 'Facebook no responde ahora. Vuelve a cargar la página en un momento.' : null };
  }
}

/* ---------- publicar ---------- */

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Mientras no se publique nada, repetir no tiene riesgo. */
async function insistir<T>(tarea: () => Promise<T>): Promise<T> {
  try { return await tarea(); } catch (e) {
    if (explicar(e)) throw e;
    await esperar(5000);
    return tarea();
  }
}

/** Sube una foto sin publicarla. */
const subirFoto = (p: Pagina, m: FotoIG) => insistir(async () => (await pedir<{ id: string }>(`${p.id}/photos`, p.access_token, { url: m.foto, published: 'false', ...(m.alt && { alt_text_custom: m.alt }) }, 60000)).id);

/** Facebook descarga el video por su cuenta. */
const subirVideo = (p: Pagina, donde: string, m: VideoIG) => insistir(async () => {
  const { video_id, upload_url } = await pedir<{ video_id: string; upload_url: string }>(`${p.id}/${donde}`, p.access_token, { upload_phase: 'start' });
  // el permiso solo se manda a Meta
  if (!upload_url.startsWith('https://rupload.facebook.com/') && !upload_url.startsWith(`${API}/`)) throw new Error('dirección inesperada');
  await leerRespuesta(await fetch(upload_url, { method: 'POST', headers: { Authorization: `OAuth ${p.access_token}`, file_url: m.video }, cache: 'no-store', signal: AbortSignal.timeout(90000) }));
  return video_id;
});

/** Lo acepta enseguida, pero lo revisa después: así se sabe si lo rechazó. */
async function mirarVideo(p: Pagina, video: string) {
  for (const fin = Date.now() + VIGILIA; Date.now() < fin;) {
    await esperar(4000);
    const como = await pedir<{ status?: { video_status?: string } }>(`${video}?fields=status`, p.access_token).then((r) => r.status?.video_status, () => undefined);
    if (como === 'ready') return;
    if (como === 'error' || como === 'upload_failed' || como === 'expired') throw new ErrorMeta(VIDEO_MALO);
  }
}

/** Sube todo, llama a "ultimo" y publica. Devuelve el enlace si lo hay. */
async function publicar(p: Pagina, texto: string, medios: MedioIG[], ultimo: () => Promise<void>): Promise<string | null> {
  const [uno] = medios, historia = esHistoria(medios), token = p.access_token;
  if (esVideoIG(uno)) {
    const donde = historia ? 'video_stories' : 'video_reels', video_id = await subirVideo(p, donde, uno);
    await ultimo();
    await pedir(`${p.id}/${donde}`, token, { upload_phase: 'finish', video_id, ...(!historia && { video_state: 'PUBLISHED', description: texto }) });
    await mirarVideo(p, video_id);
    return historia ? null : `https://www.facebook.com/reel/${video_id}`;
  }
  const fotos = await Promise.all(medios.map((m) => subirFoto(p, m as FotoIG)));
  await ultimo();
  if (historia) { await pedir(`${p.id}/photo_stories`, token, { photo_id: fotos[0] }); return null; }
  const { id } = await pedir<{ id: string }>(`${p.id}/feed`, token, { message: texto, ...Object.fromEntries(fotos.map((f, i) => [`attached_media[${i}]`, JSON.stringify({ media_fbid: f })])) });
  // sin el enlace igual quedó publicada
  const enlace = await pedir<{ permalink_url?: string }>(`${id}?fields=permalink_url`, token).then((r) => r.permalink_url, () => undefined);
  return enlace?.startsWith('https://www.facebook.com/') ? enlace : `https://www.facebook.com/${id}`;
}

export type EstadoFB = 'pedida' | 'subiendo' | 'enviando' | 'publicada' | 'fallo' | 'duda';
/** Todavía hay que esperar. */
export const EN_MARCHA: EstadoFB[] = ['pedida', 'subiendo', 'enviando'];
const DUDA = 'No se sabe si salió en Facebook. Mira la página antes de repetirla.';

/** Toma el turno. null: no se pidió, otro la tiene o la base no tiene las columnas. "antes": solo si se quedó así desde entonces. */
export async function tomarFacebook(db: SupabaseClient, id: number, desde: EstadoFB[], antes?: string): Promise<string | null> {
  const toma = db.from('instagram').update({ facebook: 'subiendo', facebook_enviado: new Date().toISOString(), facebook_fallo: null }).eq('id', id).eq('estado', 'publicada').in('facebook', desde);
  const { data } = await (antes ? toma.eq('facebook_enviado', antes) : toma).select('facebook_enviado');
  return data?.[0]?.facebook_enviado ?? null;
}

/** Publica la que ya tiene el turno y, al terminar, borra los archivos que ya nadie necesita. */
export async function publicarEnFacebook(db: SupabaseClient, id: number, turno: string) {
  const mia = (datos: { facebook: EstadoFB; facebook_fallo?: string | null; facebook_enlace?: string | null }) =>
    db.from('instagram').update(datos).eq('id', id).in('facebook', ['subiendo', 'enviando']).eq('facebook_enviado', turno).select('id');
  let enviada = false;
  const { data: fila } = await db.from('instagram').select('texto, medios').eq('id', id).maybeSingle();
  try {
    const token = permiso();
    if (!token) throw new ErrorMeta(SIN_CONECTAR);
    if (!fila) throw new Error('no se pudo leer');
    const enlace = await publicar(await leerPagina(token), fila.texto, fila.medios as MedioIG[], async () => {
      const { data, error } = await mia({ facebook: 'enviando' });
      if (error || !data.length) throw new Error('perdió el turno');
      enviada = true;
    });
    await mia({ facebook: 'publicada', facebook_enlace: enlace });
  } catch (e) {
    anotar('Facebook', 'publicar', e);
    const motivo = explicar(e);
    await mia(enviada && !motivo ? { facebook: 'duda', facebook_fallo: DUDA } : { facebook: 'fallo', facebook_fallo: motivo ?? 'Facebook no respondió.' });
  }
  if (fila) await borrarDe(db, fila.medios);
}

/** Lo que hace el reloj: sigue con las que ya salieron en Instagram y se quedaron a medias aquí. */
export async function completarFacebook(db: SupabaseClient) {
  const { data } = await db.from('instagram').select('id, facebook, facebook_enviado, publicado').eq('estado', 'publicada').in('facebook', EN_MARCHA);
  await Promise.all((data ?? []).map(async (f) => {
    const desde = Date.now() - Date.parse(f.facebook === 'pedida' ? f.publicado : f.facebook_enviado);
    if (desde < (f.facebook === 'pedida' ? TURNO : CORTADO)) return;
    const cerrar = (facebook: EstadoFB, facebook_fallo: string) => db.from('instagram').update({ facebook, facebook_fallo }).eq('id', f.id).eq('facebook', f.facebook);
    if (f.facebook === 'enviando') { await cerrar('duda', DUDA); return; }
    if (Date.now() - Date.parse(f.publicado) > TARDE) { await cerrar('fallo', 'Pasó demasiado tiempo. Revisa si todavía sirve.'); return; }
    const turno = await tomarFacebook(db, f.id, [f.facebook], f.facebook_enviado ?? undefined);
    if (turno) await publicarEnFacebook(db, f.id, turno);
  }));
}
