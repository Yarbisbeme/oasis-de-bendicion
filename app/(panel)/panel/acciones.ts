'use server';

import { randomInt, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { z } from 'zod';
import { ETIQUETA, leerPublicado } from '@/contenido';
import { esquemaContenido, esquemaFoto, esquemaFrase, primerError } from '@/contenido/esquema';
import { conHorario } from '@/contenido/horario';
import { CUBO_IG, MAX_FOTOS, type MedioIG } from '@/contenido/instagram';
import { MAX_FOTOS_HOJA } from '@/contenido/plantillas';
import type { Contenido, Foto, Frase } from '@/contenido/tipos';
import { aInstante, problemaHora } from '@/contenido/programar';
import { alDia } from '@/servidor/aldia';
import { EN_MARCHA, publicarEnFacebook, tomarFacebook } from '@/servidor/facebook';
import { enviar, esquemaPublicacion, ponerHora, seguir, vigilar } from '@/servidor/instagram';
import { borrarDe } from '@/servidor/medios';
import { conPermiso, quienEs } from '@/servidor/sesion';
import { repartir } from '@/servidor/telefono';
import { clienteServidor, clienteSesion, configurado } from '@/servidor/supabase';
import type { Aviso } from '@/servidor/avisos';
import { nombreZona, zonas, type Zona } from '@/contenido/textos';
import { camposDe, enLista, igual, juntar, poner, valor, zonaDe } from '@/contenido/campos';
import { leerBorrador } from '@/servidor/borrador';
import { leerAutores, leerMios, type Autor } from '@/servidor/mios';
import { GRUPOS, type Grupo } from '@/contenido/avisos';

/* Cada acción es una puerta pública: todas comprueban quién llama y qué manda. */

export type Fallo = { ok: false; error: string; conflicto?: boolean };
type Hecho<T = object> = ({ ok: true } & T) | Fallo;
export type EstadoForm = { error?: string; clave?: string; para?: string } | null;

const fallo = (error: string, conflicto?: boolean): Fallo => ({ ok: false, error, conflicto });
const SIN_SESION = 'Tu sesión terminó o no tienes permiso. Entra otra vez.';
const CONFLICTO = 'Otra persona guardó cambios mientras editabas. Vuelve a cargar la página para ver lo último.';
/** Lo que acaba de pasar puede haber dejado avisos para el teléfono: salen ya, sin esperar al reloj de la base. */
const sonar = () => after(() => repartir());

/* ---------- acceso ---------- */

export async function entrar(_: EstadoForm, datos: FormData): Promise<EstadoForm> {
  if (!configurado()) return { error: 'El panel todavía no está conectado.' };
  const leido = z.object({ correo: z.email(), clave: z.string().min(1).max(200) })
    .safeParse({ correo: String(datos.get('correo') ?? '').trim(), clave: datos.get('clave') });
  const mal = { error: 'El correo o la clave no coinciden.' };
  if (!leido.success) return mal;
  const supabase = await clienteSesion();
  const { data, error } = await supabase.auth.signInWithPassword({ email: leido.data.correo, password: leido.data.clave });
  if (error) {
    console.warn('Acceso rechazado:', error.status, error.code);
    if (error.code === 'email_not_confirmed') return { error: 'Falta confirmar este correo en Supabase.' };
    if (error.status === 429) return { error: 'Demasiados intentos. Espera unos minutos.' };
    return error.status && error.status < 500 ? mal : { error: 'No hay conexión con el panel. Inténtalo en un momento.' };
  }
  // la clave ya es correcta: decir que falta el permiso no le revela nada a un extraño
  const { data: perfil, error: errorPerfil } = await supabase.from('perfiles').select('id').eq('id', data.user.id).maybeSingle();
  if (!perfil) {
    console.warn('Acceso sin perfil activo:', errorPerfil?.code ?? 'no existe');
    await supabase.auth.signOut({ scope: 'local' });
    return { error: errorPerfil ? 'No se pudo comprobar tu permiso. Inténtalo en un momento.' : 'Tu clave es correcta, pero esta cuenta no tiene acceso al panel.' };
  }
  redirect('/panel');
}

export async function salir() {
  if (configurado()) await (await clienteSesion()).auth.signOut({ scope: 'local' });
  redirect('/panel/entrar');
}

export async function cambiarClave(_: EstadoForm, datos: FormData): Promise<EstadoForm> {
  const persona = await quienEs();
  if (!persona) redirect('/panel/entrar');
  const actual = String(datos.get('actual') ?? ''), nueva = String(datos.get('nueva') ?? '');
  if (nueva.length < 10 || nueva.length > 72) return { error: 'La clave nueva necesita entre 10 y 72 letras o números.' };
  if (nueva === actual) return { error: 'Elige una clave distinta a la actual.' };
  const aparte = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: malActual } = await aparte.auth.signInWithPassword({ email: persona.correo, password: actual });
  if (malActual) return { error: 'La clave actual no coincide.' };
  await aparte.auth.signOut({ scope: 'local' });
  const supabase = await clienteSesion();
  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error) return { error: 'Supabase no aceptó esa clave. Prueba con otra más larga.' };
  await supabase.auth.signOut({ scope: 'others' });
  const { error: errorMarca } = await supabase.rpc('clave_cambiada');
  if (errorMarca) return { error: 'La clave cambió, pero algo falló al terminar. Inténtalo otra vez.' };
  redirect('/panel');
}

/* ---------- contenido ---------- */

/** Lo que se guarda, como se guarda: los horarios ordenados y con su día, y sin fecha de fin donde no hace falta. */
function limpiar(contenido: Contenido): { ok: true; c: Contenido } | Fallo {
  const leido = esquemaContenido.safeParse(contenido);
  if (!leido.success) return fallo(primerError(leido.error, contenido));
  const limpio = { ...leido.data, reuniones: leido.data.reuniones.map(conHorario).sort((a, b) => a.diaSemana - b.diaSemana) };
  // un solo día no lleva fecha de fin; sin ninguna, el campo no se guarda
  if (limpio.actividades?.length) limpio.actividades = limpio.actividades.map(({ fin, ...a }) => (fin && fin !== a.inicio ? { ...a, fin } : a));
  else delete limpio.actividades;
  return { ok: true, c: limpio };
}

export async function guardar(contenido: Contenido, revision: number): Promise<Hecho<{ revision: number }>> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const l = limpiar(contenido);
  if (!l.ok) return l;
  return guardarBorrador(l.c, z.number().int().parse(revision));
}

async function guardarBorrador(contenido: Contenido, revision: number): Promise<Hecho<{ revision: number }>> {
  const { data, error } = await (await clienteSesion()).rpc('guardar_borrador', { p_contenido: contenido, p_revision: revision });
  if (error) return error.message === 'conflicto' ? fallo(CONFLICTO, true) : fallo('No se pudo guardar. Revisa tu conexión.');
  return { ok: true, revision: data };
}

/** Al salir de Contenido después de cambiar el borrador: guardar no lo hace en cada tecla, para no dibujar la página otra vez. */
export async function ponerAlDia(): Promise<void> {
  if (await conPermiso('editor')) alDia();
}

export async function publicar(revision: number, cuales: Zona[] = []): Promise<Hecho> {
  if (!(await conPermiso('admin'))) return fallo('Solo un administrador puede publicar.');
  const supabase = await clienteSesion(), p_revision = z.number().int().parse(revision);
  const partes = z.array(z.enum(zonas)).max(zonas.length).parse(cuales);
  const { data: b } = await supabase.from('borrador').select('nombres:contenido->nombres').single();
  let { error } = await supabase.rpc('publicar', { p_revision, p_partes: enLista(partes.map((p) => nombreZona({ nombres: b?.nombres as Contenido['nombres'] }, p))).slice(0, 400) });
  // la base todavía no tiene los borradores de cada quien: se publica como antes
  if (error?.code === 'PGRST202') ({ error } = await supabase.rpc('publicar', { p_revision }));
  if (error) return error.message === 'conflicto' ? fallo(CONFLICTO, true) : fallo('No se pudo publicar. La web sigue como estaba.');
  updateTag(ETIQUETA);
  sonar();
  return { ok: true };
}

/* ---------- lo de cada quien ---------- */

const esquemaCampo = z.string().regex(/^[a-z]+(\.[A-Za-z0-9]+)?$/).max(60);

/** Guarda lo que esta persona cambió, solo para ella. Se comprueba entero, como si se fuera a publicar. */
export async function guardarMios(contenido: Contenido, campos: string[], bases: Record<string, unknown>): Promise<Hecho<{ actualizado: string }>> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const l = limpiar(contenido);
  if (!l.ok) return l;
  const lista = z.array(esquemaCampo).max(200).parse(campos), b = z.record(esquemaCampo, z.unknown()).parse(bases);
  const cambios = Object.fromEntries(lista.map((k) => [k, valor(l.c, k)]));
  const soloBases = Object.fromEntries(lista.map((k) => [k, b[k] ?? null]));
  const { data, error } = await (await clienteSesion()).rpc('guardar_mis_cambios', { p_cambios: cambios, p_bases: soloBases });
  if (error) return fallo(error.code === 'PGRST202' ? 'Falta instalar los borradores de cada quien en la base de datos.' : 'No se pudo guardar. Tus cambios siguen en este aparato.');
  return { ok: true, actualizado: data };
}

/** Lo último del equipo, para ver lo que otros avisaron mientras se edita. */
export async function leerEquipo(): Promise<Hecho<{ contenido: Contenido; revision: number; publicado: Contenido; autores: Record<string, Autor> }>> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const [b, publicado, autores] = await Promise.all([leerBorrador(), leerPublicado(), leerAutores()]);
  if (!b) return fallo(SIN_SESION);
  return { ok: true, contenido: b.contenido, revision: b.revision, publicado, autores };
}

/** Dos personas cambiaron lo mismo de distinta forma: elige quien avisa. */
export type Choque = { campo: string; zona: Zona | null; mio: unknown; suyo: unknown; quien: string };
export type Eleccion = 'mio' | 'suyo';

/**
 * Pasa lo de esta persona al borrador del equipo, lo anota y le avisa a los demás.
 * Lo que otra persona cambió después en otro lado se respeta; si cambiaron lo mismo, devuelve los choques para que elija.
 */
export async function compartir(elecciones: Record<string, Eleccion>, nota: string): Promise<Hecho<{ contenido: Contenido; revision: number; aviso: Aviso | null }> | (Fallo & { choques: Choque[] })> {
  const yo = await conPermiso('editor');
  if (!yo) return fallo(SIN_SESION);
  const elegido = z.record(esquemaCampo, z.enum(['mio', 'suyo'])).parse(elecciones);
  const texto = z.string().max(300).parse(nota).trim();
  const supabase = await clienteSesion();
  for (let intento = 0; intento < 3; intento++) {
    const [mios, b, publicado, autores] = await Promise.all([leerMios(), leerBorrador(), leerPublicado(), leerAutores()]);
    if (!mios || !b) return fallo('Falta instalar los borradores de cada quien en la base de datos.');
    const equipo = b.contenido;
    let nuevo = equipo;
    const choques: Choque[] = [];
    for (const [k, mio] of Object.entries(mios.cambios)) {
      const suyo = valor(equipo, k), j = juntar(k in mios.bases ? mios.bases[k] : suyo, mio, suyo);
      if (j.choque && !elegido[k]) choques.push({ campo: k, zona: zonaDe(k), mio, suyo, quien: autores[k]?.quien !== yo.id && autores[k]?.nombre || 'Otra persona' });
      nuevo = poner(nuevo, k, structuredClone(j.choque ? (elegido[k] === 'suyo' ? suyo : mio) : j.valor));
    }
    if (choques.length) return { ...fallo('Otra persona cambió lo mismo que tú. Elige qué queda.'), choques };
    const l = limpiar(nuevo);
    if (!l.ok) return l;
    const todos = [...new Set([...camposDe(equipo), ...camposDe(l.c)])];
    const cambiadas = zonas.filter((z) => todos.some((k) => zonaDe(k) === z && !igual(valor(equipo, k), valor(l.c, k))));
    const partes = enLista(cambiadas.map((z) => nombreZona(l.c, z))) || 'los nombres del panel';
    const { data, error } = await supabase.rpc('compartir', { p_contenido: l.c, p_revision: b.revision, p_partes: partes.slice(0, 400), p_nota: texto || null });
    if (error?.message === 'conflicto') continue;
    if (error) return fallo('No se pudo avisar. Tus cambios siguen guardados; inténtalo otra vez.');
    sonar();
    alDia();
    const aviso = yo.rol === 'editor' && data !== b.revision && !igual(l.c, publicado) ? { creado: new Date().toISOString(), revision: data, atendido: false, publicado: false } : null;
    return { ok: true, contenido: l.c, revision: data, aviso };
  }
  return fallo('Otras personas están avisando a la vez. Espera un momento e inténtalo otra vez.');
}

/** Un editor no publica: le avisa a los administradores de que hay cambios listos. */
export async function avisar(cuales: Zona[]): Promise<Hecho<{ aviso: Aviso }>> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const partes = z.array(z.enum(zonas)).min(1).max(zonas.length).parse(cuales);
  const supabase = await clienteSesion();
  const { data: b } = await supabase.from('borrador').select('nombres:contenido->nombres').single();
  const nombres = partes.map((p) => nombreZona({ nombres: b?.nombres as Contenido['nombres'] }, p));
  const { data, error } = await supabase.rpc('avisar', { p_partes: nombres.join(', ').replace(/, ([^,]*)$/, ' y $1').slice(0, 400) });
  if (!error) { sonar(); alDia(); }
  if (error) return fallo(error.message === 'sin_cambios' ? 'Ya no hay cambios por publicar. Vuelve a cargar la página.' : error.code === 'PGRST202' ? 'Los avisos todavía no están instalados. Avísale tú a un administrador.' : 'No se pudo avisar. Revisa tu conexión.');
  return { ok: true, aviso: { creado: data.creado, revision: data.revision, atendido: false, publicado: false } };
}

/** Un administrador lo quita sin publicar. */
export async function quitarAviso(id: number): Promise<Hecho> {
  if (!(await conPermiso('admin'))) return fallo('Solo un administrador puede quitarlo.');
  const { error } = await (await clienteSesion()).rpc('quitar_aviso', { p_id: z.number().int().parse(id) });
  if (!error) { sonar(); alDia(); }
  return error ? fallo('No se pudo quitar el aviso. Inténtalo otra vez.') : { ok: true };
}

/** Trae una versión publicada al borrador. La web no cambia hasta publicar. */
export async function recuperar(datos: FormData) {
  if (!(await conPermiso('editor'))) redirect('/panel/entrar');
  const id = z.coerce.number().int().positive().parse(datos.get('id'));
  const supabase = await clienteSesion();
  const [version, borrador] = await Promise.all([
    supabase.from('versiones').select('contenido').eq('id', id).single(),
    supabase.from('borrador').select('revision').single(),
  ]);
  if (version.error || borrador.error) throw new Error('No se encontró esa versión.');
  const r = await guardarBorrador(esquemaContenido.parse(version.data.contenido), borrador.data.revision);
  if (!r.ok) throw new Error(r.error);
  alDia();
  redirect('/panel');
}

type Extension = 'webp' | 'jpg' | 'png' | 'mp4' | 'webm';

/** A dónde va un archivo: a la web, donde se queda, o a Instagram, donde es temporal. */
export type Destino = 'web' | 'instagram';
/** Cada foto con las que sirvieron para el diseño y su fondo, y la miniatura. */
const TOPE = { web: 4, instagram: MAX_FOTOS * (2 + MAX_FOTOS_HOJA) + 1 };

/** Da permiso para subir cada archivo directo al almacén, sin pasar por el servidor de la web. */
export async function prepararSubida(extensiones: Extension[], para: Destino): Promise<Hecho<{ archivos: { destino: string; publica: string }[] }>> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const cual = z.enum(['web', 'instagram']).parse(para);
  const leido = z.array(z.enum(['webp', 'jpg', 'png', 'mp4', 'webm'])).min(1).max(TOPE[cual]).safeParse(extensiones);
  if (!leido.success) return fallo('Ese tipo de archivo no se puede subir.');
  const almacen = (await clienteSesion()).storage.from(cual === 'web' ? 'medios' : CUBO_IG);
  const archivos = await Promise.all(leido.data.map(async (ext) => {
    const nombre = `${randomUUID()}.${ext}`;
    const { data, error } = await almacen.createSignedUploadUrl(nombre);
    return error ? null : { destino: data.signedUrl, publica: almacen.getPublicUrl(nombre).data.publicUrl };
  }));
  return archivos.every((a) => a !== null) ? { ok: true, archivos } : fallo('El almacén no respondió. Inténtalo otra vez.');
}

/* ---------- reserva ---------- */

/** Lo que agrega un administrador queda aprobado; lo de un editor espera su visto bueno. */
export async function agregarPieza(pieza: { tipo: 'foto'; datos: Foto } | { tipo: 'frase'; datos: Frase }): Promise<Hecho> {
  const yo = await conPermiso('editor');
  if (!yo) return fallo(SIN_SESION);
  const leido = z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('foto'), datos: esquemaFoto }), z.strictObject({ tipo: z.literal('frase'), datos: esquemaFrase }),
  ]).safeParse(pieza);
  if (!leido.success) return fallo(leido.error.issues[0].message);
  const { error } = await (await clienteSesion()).from('reserva').insert({ ...leido.data, aprobado: yo.rol === 'admin' });
  if (error) return fallo('No se pudo agregar a la reserva.');
  sonar();
  alDia();
  return { ok: true };
}

export async function aprobarPieza(id: number): Promise<Hecho> {
  if (!(await conPermiso('admin'))) return fallo('Solo un administrador puede aprobar.');
  const { data, error } = await (await clienteSesion()).from('reserva').update({ aprobado: true }).eq('id', z.number().int().parse(id)).select('id');
  if (error || !data.length) return fallo('No se pudo aprobar.');
  sonar();
  alDia();
  return { ok: true };
}

export async function quitarPieza(id: number): Promise<Hecho> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const { data, error } = await (await clienteSesion()).from('reserva').delete().eq('id', z.number().int().parse(id)).select('id');
  if (error || !data.length) return fallo('No se pudo quitar. Lo aprobado solo lo quita un administrador.');
  alDia();
  return { ok: true };
}

export async function encenderAutomatico(activo: boolean): Promise<Hecho> {
  if (!(await conPermiso('admin'))) return fallo('Solo un administrador puede cambiar esto.');
  const { data, error } = await (await clienteSesion()).from('automatico').update({ activo: z.boolean().parse(activo) }).eq('id', 1).select('id');
  if (error || !data.length) return fallo('No se pudo guardar el cambio.');
  alDia();
  return { ok: true };
}

/* ---------- instagram ---------- */

/** Prepara una publicación nueva o cambia una pendiente. Todavía no sale nada. */
export async function guardarInstagram(id: number | null, publicacion: { texto: string; medios: MedioIG[] }): Promise<Hecho<{ id: number; revision: number }>> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const leido = esquemaPublicacion.safeParse(publicacion);
  if (!leido.success) return fallo(leido.error.issues[0].message);
  const tabla = (await clienteSesion()).from('instagram');
  const antes = id === null ? null : (await tabla.select('medios').eq('id', z.number().int().parse(id)).maybeSingle()).data;
  const { data, error } = await (id === null ? tabla.insert(leido.data) : tabla.update(leido.data).eq('id', z.number().int().parse(id)).eq('estado', 'pendiente')).select('id, revision');
  if (error || !data.length) return fallo(id === null ? 'No se pudo guardar. Revisa tu conexión.' : 'Ya no se puede cambiar: alguien la quitó o la está publicando.');
  // lo que tenía antes y ya no usa
  const db = antes && clienteServidor();
  if (db) after(() => borrarDe(db, antes.medios));
  sonar();
  alDia();
  return { ok: true, ...data[0] };
}

export async function quitarInstagram(id: number): Promise<Hecho> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const { data, error } = await (await clienteSesion()).from('instagram').delete().eq('id', z.number().int().parse(id)).select('medios');
  if (error || !data.length) return fallo('No se pudo quitar. Un editor solo quita las que preparó.');
  const db = clienteServidor();
  if (db) after(() => borrarDe(db, data[0].medios));
  alDia();
  return { ok: true };
}

/** Publicar y programar los hace el servidor, sin la sesión de nadie: aquí se anota quién lo pidió. */
async function anotarInstagram(yo: { id: string; nombre: string }, campo: 'enviada' | 'programada' | 'sin_hora' | 'en_facebook' | 'sin_facebook', id: number) {
  const db = clienteServidor();
  if (!db) return;
  const { data } = await db.from('instagram').select('texto').eq('id', id).maybeSingle();
  const { error } = await db.from('registro').insert({ quien: yo.id, nombre: yo.nombre, area: 'instagram', campo, despues: { texto: data?.texto ?? '' } });
  // PGRST205: el registro todavía no está instalado
  if (error && error.code !== 'PGRST205') console.error('No se anotó en el registro:', error.code);
}

const siFacebook = z.boolean().optional();

/** Empieza a publicar. La revisión es la que el administrador tenía delante. facebook: también en la página; sin él, no está conectada. */
export async function enviarInstagram(id: number, revision: number, facebook?: boolean): Promise<Hecho> {
  const yo = await conPermiso('admin');
  if (!yo) return fallo('Solo un administrador puede publicar.');
  const mal = await enviar(z.number().int().parse(id), z.number().int().parse(revision), { facebook: siFacebook.parse(facebook) });
  if (!mal) {
    after(() => anotarInstagram(yo, 'enviada', id));
    // al terminar, a quien la preparó le llega que salió
    after(async () => { await vigilar(id); await repartir(); });
  }
  alDia();
  return mal ? fallo(mal) : { ok: true };
}

/** Deja lista la que el administrador tenía delante para que salga sola a esa hora de Santo Domingo. null: le quita la hora. */
export async function programarInstagram(id: number, revision: number, cuando: { fecha: string; hora: string } | null, facebook?: boolean): Promise<Hecho> {
  const yo = await conPermiso('admin');
  if (!yo) return fallo('Solo un administrador puede programar.');
  const c = z.object({ fecha: z.string(), hora: z.string() }).nullable().parse(cuando), mal = c && problemaHora(c.fecha, c.hora);
  if (mal) return fallo(mal);
  const no = await ponerHora(z.number().int().parse(id), z.number().int().parse(revision), c && aInstante(c.fecha, c.hora), siFacebook.parse(facebook));
  if (!no) { after(() => anotarInstagram(yo, c ? 'programada' : 'sin_hora', id)); sonar(); }
  alDia();
  return no ? fallo(no) : { ok: true };
}

/** Pregunta si ya salió. Si el servidor la dejó a medias, la termina. true: ya no hay que esperar. */
export async function seguirInstagram(id: number): Promise<boolean> {
  if (!(await conPermiso('admin'))) return false;
  const termino = await seguir(z.number().int().parse(id));
  if (termino) alDia();
  return termino;
}

/** Otra vez, solo en Facebook. La pide un administrador que ya vio que no salió. */
export async function repetirFacebook(id: number): Promise<Hecho> {
  const yo = await conPermiso('admin');
  if (!yo) return fallo('Solo un administrador puede publicar.');
  const db = clienteServidor(), turno = db && (await tomarFacebook(db, z.number().int().parse(id), ['fallo', 'duda']));
  if (turno) {
    after(() => anotarInstagram(yo, 'en_facebook', id));
    after(() => publicarEnFacebook(db, id, turno));
  }
  alDia();
  return turno ? { ok: true } : fallo('Ya no se puede: alguien la publicó o la dejó así.');
}

/** Se queda solo en Instagram, y sus archivos se borran. */
export async function dejarFacebook(id: number): Promise<Hecho> {
  const yo = await conPermiso('admin');
  if (!yo) return fallo('Solo un administrador puede hacerlo.');
  const db = clienteServidor();
  const { data } = db ? await db.from('instagram').update({ facebook: null, facebook_fallo: null }).eq('id', z.number().int().parse(id)).in('facebook', ['fallo', 'duda']).select('medios') : { data: null };
  if (db && data?.length) {
    after(() => anotarInstagram(yo, 'sin_facebook', id));
    after(() => borrarDe(db, data[0].medios));
  }
  alDia();
  return data?.length ? { ok: true } : fallo('No se pudo quitar el aviso. Vuelve a cargar la página.');
}

/** Solo mira. true: ya no hay que esperar. */
export async function seguirFacebook(id: number): Promise<boolean> {
  if (!(await conPermiso('admin'))) return false;
  const { data, error } = await (await clienteSesion()).from('instagram').select('facebook').eq('id', z.number().int().parse(id)).maybeSingle();
  if (error || EN_MARCHA.includes(data?.facebook)) return false;
  alDia();
  return true;
}

/* ---------- avisos ---------- */

/** Sin ids, todos los suyos. Cada quien solo marca los suyos: lo comprueba la base. */
export async function marcarLeidos(ids?: number[]): Promise<Hecho> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const cuales = z.array(z.number().int()).max(100).optional().parse(ids);
  const q = (await clienteSesion()).from('notificaciones').update({ leido: new Date().toISOString() }).is('leido', null);
  const { error } = await (cuales ? q.in('id', cuales) : q);
  return error ? fallo('No se pudieron marcar. Inténtalo otra vez.') : { ok: true };
}

const esquemaAjustes = z.strictObject({
  telefono: z.strictObject(Object.fromEntries(GRUPOS.map((g) => [g.id, z.boolean()])) as Record<Grupo, z.ZodBoolean>),
  desde: z.number().int().min(0).max(23), hasta: z.number().int().min(0).max(23),
});

export async function guardarAjustesAvisos(ajustes: z.infer<typeof esquemaAjustes>): Promise<Hecho> {
  const yo = await conPermiso('editor');
  if (!yo) return fallo(SIN_SESION);
  const leido = esquemaAjustes.safeParse(ajustes);
  if (!leido.success) return fallo('No se pudo guardar.');
  const { telefono, desde, hasta } = leido.data;
  const { error } = await (await clienteSesion()).from('ajustes_avisos').upsert({ quien: yo.id, telefono, silencio_desde: desde, silencio_hasta: hasta });
  if (error) return fallo('No se pudo guardar. Revisa tu conexión.');
  alDia();
  return { ok: true };
}

/** Lo que da el navegador al aceptar el permiso. Solo sirve para mandarle avisos a ese aparato. */
const esquemaAparato = z.object({
  endpoint: z.url().startsWith('https://').max(1000),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{20,200}$/), auth: z.string().regex(/^[\w-]{10,100}$/) }),
});

export async function guardarAparato(suscripcion: unknown, nombre: string): Promise<Hecho<{ id: number }>> {
  const yo = await conPermiso('editor');
  if (!yo) return fallo(SIN_SESION);
  const leido = esquemaAparato.safeParse(suscripcion), cual = z.string().trim().min(1).max(60).safeParse(nombre);
  if (!leido.success || !cual.success) return fallo('Este navegador no dio lo necesario para avisarte.');
  const db = clienteServidor();
  if (!db) return fallo('Falta SUPABASE_SECRET_KEY en el servidor.');
  // si otra persona lo usaba en este mismo navegador, ahora es de quien lo activó
  const { data, error } = await db.from('aparatos').upsert({ quien: yo.id, endpoint: leido.data.endpoint, p256dh: leido.data.keys.p256dh, auth: leido.data.keys.auth, nombre: cual.data }, { onConflict: 'endpoint' }).select('id').single();
  if (error) return fallo(error.code === 'PGRST205' ? 'Los avisos todavía no están instalados en la base de datos.' : 'No se pudo guardar este aparato. Inténtalo otra vez.');
  alDia();
  return { ok: true, id: data.id };
}

export async function quitarAparato(id: number): Promise<Hecho> {
  if (!(await conPermiso('editor'))) return fallo(SIN_SESION);
  const { data, error } = await (await clienteSesion()).from('aparatos').delete().eq('id', z.number().int().parse(id)).select('id');
  if (error || !data.length) return fallo('No se pudo quitar.');
  alDia();
  return { ok: true };
}

export async function probarAvisos(): Promise<Hecho> {
  const yo = await conPermiso('editor');
  if (!yo) return fallo(SIN_SESION);
  const db = clienteServidor();
  if (!db) return fallo('Falta SUPABASE_SECRET_KEY en el servidor.');
  const { error } = await db.rpc('notificar_prueba', { p_para: yo.id });
  if (error) return fallo('No se pudo mandar. Inténtalo otra vez.');
  await repartir(db);
  return { ok: true };
}

/* ---------- equipo ---------- */

/** Sin letras que se confundan al dictarla. */
const claveTemporal = () => Array.from({ length: 14 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');
const SIN_CUENTAS = 'Falta SUPABASE_SECRET_KEY en el servidor para manejar cuentas.';

export async function agregarPersona(_: EstadoForm, datos: FormData): Promise<EstadoForm> {
  if (!(await conPermiso('admin'))) return { error: SIN_SESION };
  const leido = z.object({ nombre: z.string().trim().min(2).max(80), correo: z.email().max(200), rol: z.enum(['admin', 'editor']) })
    .safeParse({ nombre: datos.get('nombre'), correo: String(datos.get('correo') ?? '').trim().toLowerCase(), rol: datos.get('rol') });
  if (!leido.success) return { error: 'Revisa el nombre y el correo.' };
  const cuentas = clienteServidor();
  if (!cuentas) return { error: SIN_CUENTAS };
  const clave = claveTemporal();
  const { data, error } = await cuentas.auth.admin.createUser({ email: leido.data.correo, password: clave, email_confirm: true });
  if (error) return { error: error.code === 'email_exists' ? 'Ese correo ya tiene una cuenta.' : 'No se pudo crear la cuenta.' };
  const { error: errorPerfil } = await (await clienteSesion()).from('perfiles').insert({ id: data.user.id, ...leido.data });
  if (errorPerfil) {
    await cuentas.auth.admin.deleteUser(data.user.id);
    return { error: 'No se pudo crear la cuenta.' };
  }
  alDia();
  return { clave, para: leido.data.nombre };
}

export async function cambiarPersona(id: string, cambio: { rol?: 'admin' | 'editor'; activo?: boolean }): Promise<Hecho> {
  const yo = await conPermiso('admin');
  if (!yo) return fallo(SIN_SESION);
  const leido = z.object({ id: z.uuid(), cambio: z.strictObject({ rol: z.enum(['admin', 'editor']).optional(), activo: z.boolean().optional() }) }).safeParse({ id, cambio });
  if (!leido.success || id === yo.id) return fallo('Ese cambio no se puede hacer.');
  const { data, error } = await (await clienteSesion()).from('perfiles').update(leido.data.cambio).eq('id', id).select('id');
  return error || !data.length ? fallo('No se pudo guardar el cambio.') : { ok: true };
}

export async function nuevaClave(id: string): Promise<Hecho<{ clave: string }>> {
  const yo = await conPermiso('admin');
  if (!yo) return fallo(SIN_SESION);
  if (!z.uuid().safeParse(id).success || id === yo.id) return fallo('Tu propia clave se cambia en "Mi clave".');
  const cuentas = clienteServidor();
  if (!cuentas) return fallo(SIN_CUENTAS);
  // primero la marca: si lo segundo falla, la persona solo tendrá que cambiar su clave
  const { data, error } = await (await clienteSesion()).from('perfiles').update({ debe_cambiar_clave: true }).eq('id', id).select('id');
  if (error || !data.length) return fallo('No se encontró a esa persona.');
  const clave = claveTemporal();
  const { error: errorClave } = await cuentas.auth.admin.updateUserById(id, { password: clave });
  return errorClave ? fallo('No se pudo cambiar la clave.') : { ok: true, clave };
}
