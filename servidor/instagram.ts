import 'server-only';
import { after } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { esArchivoIG, esquemaDiseno } from '@/contenido/esquema';
import { esHistoria, esVideoIG, MAX_ALT, MAX_FOTOS, problema, type MedioIG } from '@/contenido/instagram';
import { SITIO } from '@/contenido/iglesia';
import { diceHora } from '@/contenido/programar';
import { deDiseno } from '@/contenido/plantillas';
import { completarFacebook, conectada, publicarEnFacebook, tomarFacebook, type EstadoFB } from './facebook';
import { borrarDe, DIAS_FALLO } from './medios';
import { anotar as anotarMeta, avisoVence, ErrorMeta, pedir, quedan } from './meta';
import { esquemaHoja } from './plantillas';
import { conPermiso } from './sesion';
import { clienteServidor, clienteSesion } from './supabase';

/* Instagram publica en dos pasos: primero descarga los archivos en un "contenedor" y después lo publica.
   Un contenedor solo sirve una vez, así que repetir el segundo paso nunca duplica la publicación.
   Usa la API de Instagram con Unified Login. El permiso está solo en INSTAGRAM_TOKEN y nunca se escribe en los registros. */

/** Código nuestro, no de Meta: el permiso sirve pero no tiene ninguna cuenta. */
const SIN_CUENTA = -77;
/** Quien publica anota la hora en "enviado" antes de cada paso. Mientras sea reciente, nadie más toca esa publicación. */
const TURNO = 120000;
/** Lo que se queda mirando el servidor después de pulsar Publicar. La página permite 300 segundos en total. */
const VIGILIA = 230000;
/** Si en este tiempo no quedó anotado el contenedor, el envío se cortó antes de llegar a Instagram. */
const CORTADO = 3 * 60000;
/** A una programada que falla por algo pasajero se le da otra oportunidad cada 5 minutos, durante media hora. */
const REPETIR = 5 * 60000, INSISTIR = 30 * 60000;
/** Más tarde que esto ya no sale: un "hoy te esperamos" al día siguiente confunde. */
const TARDE = 2 * 3600000;

const VENCIO = 'El permiso de Instagram venció o fue retirado. Hay que generar uno nuevo en Meta y ponerlo en Vercel.';
/** Lo que se le dice a la persona. undefined: no se sabe si pasó algo; conviene volver a mirar. */
function explicar(e: unknown): string | undefined {
  if (!(e instanceof ErrorMeta)) return;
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
  if (e.codigo === SIN_CUENTA) return 'El permiso no tiene ninguna cuenta de Instagram. Al generarlo en Meta hay que elegir la de la iglesia.';
  if (e.codigo === 10 || (e.codigo >= 200 && e.codigo < 300)) return 'El permiso de Instagram no deja publicar. Al generarlo hay que aceptar la opción de publicar contenido.';
  if (e.codigo === 9 || e.codigo === 4 || e.codigo === 17 || e.codigo === 32) return 'Instagram pidió esperar un poco. Inténtalo más tarde.';
}
const NO_SALIO = 'Instagram no pudo preparar la publicación. Inténtalo otra vez.', SE_CORTO = 'El envío se cortó antes de llegar a Instagram. Inténtalo otra vez.';
/** Los que suelen arreglarse solos. */
const PASAJEROS = [2207003, 2207052].map((sub) => explicar(new ErrorMeta(0, sub))!).concat(NO_SALIO, SE_CORTO);
const anotar = (que: string, e: unknown) => anotarMeta('Instagram', que, e);

/** Instagram descarga los archivos por su cuenta: tienen que estar en el almacén, y las fotos en JPG. */
const subido = (tipo: string) => z.string().max(500).refine((r) => r.startsWith('http') && r.endsWith(tipo) && esArchivoIG(r), 'Ese archivo no se subió desde el panel.');
const imagen = z.string().max(500).refine(esArchivoIG, 'Ese archivo no es de la web.');

const foto = z.strictObject({ foto: subido('.jpg'), alt: z.string().trim().max(MAX_ALT, `La descripción de la foto pasa de ${MAX_ALT} letras.`), diseno: z.union([esquemaHoja, esquemaDiseno.transform((d) => deDiseno(d, true))]).optional() });

const esquemaMediosIG = z.array(z.union([
  foto.extend({ historia: z.literal(true).optional(), mini: imagen.optional() }),
  z.strictObject({ video: subido('.mp4'), poster: imagen, historia: z.literal(true).optional(), mini: imagen.optional(), base: foto.optional() }),
])).min(1).max(MAX_FOTOS);

export const esquemaPublicacion = z.strictObject({ texto: z.string().trim().max(5000), medios: esquemaMediosIG })
  .superRefine((p, c) => { const mal = problema(p.texto, p.medios); if (mal) c.addIssue({ code: 'custom', message: mal }); });

/* ---------- cuenta ---------- */

const permiso = () => process.env.INSTAGRAM_TOKEN?.trim() || null;

type Cuenta = { id: string; username: string; profile_picture_url?: string };
/** El permiso es de la aplicación, no de la persona: hay que preguntarle qué cuenta le asignaron. */
async function quien(token: string, espera?: number) {
  const { data } = await pedir<{ data: Cuenta[] }>('me/assigned_instagram_accounts?fields=id,username,profile_picture_url', token, undefined, espera);
  if (!data?.[0]) throw new ErrorMeta(SIN_CUENTA, 0);
  return data[0];
}

/** pagina: la de Facebook, si también se puede publicar en ella. */
export type Conexion = { usuario: string | null; retrato: string | null; aviso: string | null; lista: boolean; pagina: string | null };

async function conexion(): Promise<Conexion> {
  const no = (aviso: string): Conexion => ({ usuario: null, retrato: null, aviso, lista: false, pagina: null });
  const token = permiso();
  if (!token) return no('Falta conectar la cuenta. Ya puedes preparar publicaciones; se podrán enviar cuando el permiso de Instagram esté en Vercel.');
  try {
    const [c, dias, fb] = await Promise.all([quien(token, 6000), quedan(token), conectada()]);
    return { usuario: c.username, retrato: c.profile_picture_url ?? null, lista: true, pagina: fb.pagina, aviso: [avisoVence('Instagram', dias), fb.aviso].filter(Boolean).join(' ') || null };
  } catch (e) {
    anotar('leer la cuenta', e);
    return no(explicar(e) ?? 'Instagram no responde ahora. Vuelve a cargar la página en un momento.');
  }
}

/* ---------- publicaciones ---------- */

export type Publicacion = {
  id: number; texto: string; medios: MedioIG[]; estado: 'pendiente' | 'enviando' | 'publicada'; revision: number;
  enlace: string | null; publicado: string | null; fallo: string | null; autor: string; mia: boolean;
  /** Cuándo sale sola. null: no tiene hora. */
  programada: string | null;
  /** null: no se pidió, o hace días que se dejó sin publicar. */
  facebook: { estado: EstadoFB; fallo: string | null; enlace: string | null } | null;
};

/** Para la página del panel. null: falta instalar sus tablas en la base de datos. */
export async function leerInstagram() {
  const yo = await conPermiso('editor');
  if (!yo) throw new Error('Sin permiso.');
  const db = await clienteSesion();
  const campos = 'id, texto, medios, estado, revision, enlace, publicado, fallo, creado_por, perfiles(nombre)';
  const [abiertas, horas, hechas, cuenta, enFacebook] = await Promise.all([
    db.from('instagram').select(campos).neq('estado', 'publicada').order('id', { ascending: false }),
    // aparte: si la base todavía no tiene la columna, lo demás sigue funcionando
    db.from('instagram').select('id, programada').eq('estado', 'pendiente').not('programada', 'is', null),
    db.from('instagram').select(campos).eq('estado', 'publicada').order('publicado', { ascending: false }).limit(12),
    conexion(),
    // igual que las horas
    db.from('instagram').select('id, facebook, facebook_fallo, facebook_enlace, publicado').not('facebook', 'is', null).order('id', { ascending: false }).limit(100),
  ]);
  if (abiertas.error?.code === 'PGRST205') return null;
  if (abiertas.error || hechas.error) throw new Error('No se pudieron leer las publicaciones.');
  const hora = new Map((horas.data ?? []).map((f) => [f.id as number, f.programada as string]));
  const viejo = Date.now() - DIAS_FALLO * 86400000;
  const fb = new Map((enFacebook.data ?? []).filter((f) => !(['fallo', 'duda'].includes(f.facebook) && Date.parse(f.publicado) < viejo))
    .map((f) => [f.id as number, { estado: f.facebook as EstadoFB, fallo: f.facebook_fallo as string | null, enlace: f.facebook_enlace as string | null }]));
  const limpiar = (filas: typeof abiertas.data) => filas.flatMap((f): Publicacion[] => {
    const medios = esquemaMediosIG.safeParse(f.medios);
    return medios.success ? [{ id: f.id, texto: f.texto, medios: medios.data, estado: f.estado, revision: f.revision, enlace: f.enlace, publicado: f.publicado, fallo: f.fallo, programada: hora.get(f.id) ?? null, facebook: fb.get(f.id) ?? null, mia: f.creado_por === yo.id, autor: (f.perfiles as unknown as { nombre: string } | null)?.nombre ?? 'Alguien del equipo' }] : [];
  });
  // primero lo que está saliendo, después lo que tiene hora y al final lo demás
  const orden = (p: Publicacion) => (p.estado === 'enviando' ? 0 : p.programada ? Date.parse(p.programada) : Infinity);
  const lista = limpiar(abiertas.data).sort((a, b) => (orden(a) === orden(b) ? 0 : orden(a) - orden(b)));
  if (enFacebook.error && cuenta.pagina) {
    cuenta.pagina = null;
    cuenta.aviso = [cuenta.aviso, 'Para publicar también en Facebook falta actualizar la base de datos. Las instrucciones están en el README del proyecto.'].filter(Boolean).join(' ');
  }
  return { cuenta, abiertas: lista, publicadas: limpiar(hechas.data), conReloj: !horas.error };
}

/** La devuelve a pendiente con el motivo. Si tenía hora y fue algo pasajero, la conserva y el reloj la intenta otra vez. */
async function soltar(db: SupabaseClient, id: number, fallo: string) {
  const { data } = await db.from('instagram').select('programada').eq('id', id).maybeSingle();
  const hora: string | null = data?.programada ?? null, insiste = !!hora && PASAJEROS.includes(fallo) && Date.now() - Date.parse(hora) < INSISTIR;
  await db.from('instagram').update({ estado: 'pendiente', contenedor: null, ...(insiste ? { fallo: 'No salió a la primera. Se intenta otra vez en unos minutos.' } : { fallo: hora ? noSalioA(hora, fallo) : fallo, ...(hora && { programada: null }) }) })
    .eq('id', id).eq('estado', 'enviando');
}
/** El día se escribe completo: se puede leer mucho después. */
const noSalioA = (hora: string, motivo: string) => `No salió el ${diceHora(hora, null)} ${motivo}`;

const crear = async (cuenta: string, token: string, datos: Record<string, string>) => (await pedir<{ id: string }>(`${cuenta}/media`, token, datos)).id;

async function preparar(cuenta: string, token: string, texto: string, medios: MedioIG[]) {
  const [uno] = medios;
  if (esHistoria(medios)) return crear(cuenta, token, { media_type: 'STORIES', ...(esVideoIG(uno) ? { video_url: uno.video } : { image_url: uno.foto }) });
  if (esVideoIG(uno)) return crear(cuenta, token, { media_type: 'REELS', video_url: uno.video, caption: texto, share_to_feed: 'true' });
  const foto = (m: MedioIG) => ('foto' in m ? { image_url: m.foto, ...(m.alt && { alt_text: m.alt }) } : null)!;
  if (medios.length === 1) return crear(cuenta, token, { ...foto(uno), caption: texto });
  const hijos = await Promise.all(medios.map((m) => crear(cuenta, token, { ...foto(m), is_carousel_item: 'true' })));
  return crear(cuenta, token, { media_type: 'CAROUSEL', children: hijos.join(','), caption: texto });
}

/** Le dice al reloj de la base a dónde avisar. Así la dirección de la web se escribe en un solo lugar. */
const conectarReloj = (db: SupabaseClient) => db.rpc('conectar_reloj', { p_direccion: `${SITIO}/automatico/instagram` });

/** undefined: Facebook no está conectado y no se toca. */
const conFacebook = (si?: boolean) => (si === undefined ? {} : { facebook: si ? 'pedida' : null });

/** Le pone hora a la revisión que el administrador tenía delante, o se la quita con null. */
export async function ponerHora(id: number, revision: number, hora: Date | null, facebook?: boolean): Promise<string | null> {
  const db = clienteServidor();
  if (!db || !permiso()) return 'Falta conectar la cuenta de Instagram.';
  // sin reloj quedaría esperando para siempre
  if (hora && (await conectarReloj(db)).error) return 'No se pudo guardar la hora. Inténtalo otra vez.';
  // sin "enviado" el reloj no la confunde con un intento anterior
  const { data, error } = await db.from('instagram').update({ programada: hora?.toISOString() ?? null, enviado: null, fallo: null, ...conFacebook(facebook) })
    .eq('id', id).eq('estado', 'pendiente').eq('revision', revision).select('id');
  if (error) return 'No se pudo guardar la hora. Inténtalo otra vez.';
  return data.length ? null : 'Alguien la cambió o ya se está publicando. Vuelve a cargar la página.';
}

/** Lo que hace el reloj: publica lo que ya tiene que salir y termina lo que quedó a medias. */
export async function publicarProgramadas() {
  const db = clienteServidor();
  if (!db) return;
  // la tarea diaria también pasa por aquí: si cambia el dominio, el reloj se entera
  await Promise.all([retomar(db), conectarReloj(db), completarFacebook(db)]);
  const { data, error } = await db.from('instagram').select('id, revision, programada, enviado').eq('estado', 'pendiente').lte('programada', new Date().toISOString()).order('programada').limit(10);
  if (error) return anotar('leer las programadas', error);
  await Promise.all(data.map(async (f) => {
    if (Date.now() - Date.parse(f.programada) > TARDE) {
      await db.from('instagram').update({ programada: null, fallo: noSalioA(f.programada, 'Pasó demasiado tiempo. Revisa si todavía sirve y publícala.') }).eq('id', f.id).eq('estado', 'pendiente').eq('programada', f.programada);
      return;
    }
    if (f.enviado && Date.now() - Date.parse(f.enviado) < REPETIR) return;
    if (!(await enviar(f.id, f.revision, { hora: f.programada }))) await vigilar(f.id);
  }));
}

/** Primer paso. Solo se puede empezar una vez, y con la revisión que el administrador tenía delante. "hora": la programada, si la envía el reloj. */
export async function enviar(id: number, revision: number, { hora, facebook }: { hora?: string; facebook?: boolean } = {}): Promise<string | null> {
  const db = clienteServidor(), token = permiso();
  if (!db || !token) return 'Falta conectar la cuenta de Instagram.';
  const toma = db.from('instagram').update({ estado: 'enviando', enviado: new Date().toISOString(), contenedor: null, fallo: null, ...conFacebook(facebook) }).eq('id', id).eq('estado', 'pendiente').eq('revision', revision);
  // si le cambiaron la hora entre medio, ya no toca
  const { data, error } = await (hora ? toma.eq('programada', hora) : toma).select('texto, medios');
  if (error) return 'No se pudo empezar. Revisa tu conexión.';
  if (!data.length) return 'Alguien la cambió o ya la está publicando. Vuelve a cargar la página.';
  try {
    const { id: cuenta } = await quien(token);
    const contenedor = await preparar(cuenta, token, data[0].texto, esquemaMediosIG.parse(data[0].medios));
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

/** Toma el turno. null: otro lo tomó antes o la publicación ya terminó. */
async function tomar(db: SupabaseClient, id: number, antes: string): Promise<string | null> {
  const { data } = await db.from('instagram').update({ enviado: new Date().toISOString() }).eq('id', id).eq('estado', 'enviando').eq('enviado', antes).select('enviado');
  return data?.[0]?.enviado ?? null;
}

/** Segundo paso, después de responder: publica sola aunque se cierre el panel. */
export async function vigilar(id: number) {
  const db = clienteServidor(), token = permiso(), fin = Date.now() + VIGILIA;
  if (!db || !token) return;
  const { data: fila } = await db.from('instagram').select('contenedor, enviado').eq('id', id).eq('estado', 'enviando').maybeSingle();
  if (!fila?.contenedor) return;
  let turno: string | null = fila.enviado, espera = 2000;
  while (Date.now() < fin) {
    await new Promise((r) => setTimeout(r, espera));
    turno = await tomar(db, id, turno!);
    if (!turno || (await mirar(db, token, id, fila.contenedor))) return;
    espera = Math.min(20000, espera * 1.5);
  }
}

/** Por si el servidor se apagó antes de terminar. Devuelve true cuando ya no hay nada que esperar. */
export async function seguir(id: number): Promise<boolean> {
  const db = clienteServidor(), token = permiso();
  if (!db || !token) return false;
  const { data: fila, error } = await db.from('instagram').select('estado, contenedor, enviado').eq('id', id).maybeSingle();
  if (error) return false;
  if (!fila || fila.estado !== 'enviando') return true;
  const hace = Date.now() - Date.parse(fila.enviado);
  if (!fila.contenedor) {
    if (hace < CORTADO) return false;
    await soltar(db, id, SE_CORTO);
    return true;
  }
  if (hace < TURNO || !(await tomar(db, id, fila.enviado))) return false;
  return mirar(db, token, id, fila.contenedor);
}

/** La tarea diaria termina las que hayan quedado a medias. */
export async function retomar(db: SupabaseClient) {
  const { data } = await db.from('instagram').select('id').eq('estado', 'enviando');
  await Promise.all((data ?? []).map((f) => seguir(f.id)));
}

/** Pregunta cómo va y, si está lista, la publica. Solo lo llama quien tiene el turno. */
async function mirar(db: SupabaseClient, token: string, id: number, contenedor: string): Promise<boolean> {
  const estado = async () => (await pedir<{ status_code: string }>(`${contenedor}?fields=status_code`, token)).status_code;
  try {
    let como = await estado(), medio: string | null = null;
    if (como === 'FINISHED') {
      const { id: cuenta } = await quien(token);
      try {
        medio = (await pedir<{ id: string }>(`${cuenta}/media_publish`, token, { creation_id: contenedor })).id;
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
    const enlace = medio && (await pedir<{ permalink?: string }>(`${medio}?fields=permalink`, token).then((m) => m.permalink, () => null));
    const { data, error } = await db.from('instagram').update({ estado: 'publicada', publicado: new Date().toISOString(), fallo: null, enlace: enlace?.startsWith('https://www.instagram.com/') ? enlace : null }).eq('id', id).eq('estado', 'enviando').select('medios');
    // Instagram ya tiene su copia. Lo de Facebook va aparte para no hacer esperar a quien pregunta
    if (data?.[0]) after(async () => {
      const turno = await tomarFacebook(db, id, ['pedida']);
      await (turno ? publicarEnFacebook(db, id, turno) : borrarDe(db, data[0].medios));
    });
    return !error;
  } catch (e) {
    anotar('seguir', e);
    const motivo = explicar(e);
    // con el permiso vencido no se sabrá nunca más; lo demás puede ser un corte
    if (motivo === VENCIO) { await soltar(db, id, motivo); return true; }
    return false;
  }
}
