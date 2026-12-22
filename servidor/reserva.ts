import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { esquemaContenido, esquemaFoto, esquemaFrase } from '@/contenido/esquema';
import { frasesDe } from '@/contenido/frases';
import { esVideo, type Contenido, type Foto, type Frase } from '@/contenido/tipos';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

/* Cuando pasan 7 días sin publicar, la web cambia sola una foto de la portada y una de las frases con lo que hay aprobado en la reserva. */

type Comun = { id: number; aprobado: boolean; usado: string | null; autor: string };
export type PiezaFoto = Comun & { tipo: 'foto'; datos: Foto };
export type PiezaFrase = Comun & { tipo: 'frase'; datos: Frase };
type Pieza = PiezaFoto | PiezaFrase;

const DIAS = 7, DIA = 86400000;
/** Los lugares que también se ven en el celular; primero los que aparecen al abrir. */
const LUGARES = [[0, 1], [1, 2], [0, 0], [1, 1], [0, 2], [1, 0]];
const enSantoDomingo = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' });

const iguales = (a: Frase, b: Frase) => a.texto === b.texto && a.ref === b.ref;
export const enLaWeb = (c: Contenido, p: Pieza) => (p.tipo === 'foto' ? c.muro.flat().some((m) => !esVideo(m) && m.src === p.datos.src) : frasesDe(c).some((f) => iguales(f, p.datos)));

/** Lo siguiente en cambiar: primero lo que no se ha usado y después lo que se usó hace más tiempo. Nunca lo que ya está puesto. */
function elegir(contenido: Contenido, piezas: Pieza[], turno: number) {
  const libres = piezas.filter((p) => p.aprobado && !enLaWeb(contenido, p))
    .sort((a, b) => (a.usado ?? '').localeCompare(b.usado ?? '') || a.id - b.id);
  const lugares = LUGARES.filter(([c, f]) => !esVideo(contenido.muro[c][f]));
  return {
    foto: libres.find((p) => p.tipo === 'foto') ?? null,
    frase: libres.find((p) => p.tipo === 'frase') ?? null,
    lugar: lugares[turno % lugares.length],
  };
}

async function leer(db: SupabaseClient) {
  const [reserva, automatico, version] = await Promise.all([
    db.from('reserva').select('id, tipo, datos, aprobado, usado, perfiles(nombre)').order('id'),
    db.from('automatico').select('activo, turno').single(),
    db.from('versiones').select('id, contenido, publicado').order('id', { ascending: false }).limit(1).maybeSingle(),
  ]);
  // falta instalar la tabla en la base de datos
  if (reserva.error?.code === 'PGRST205') return null;
  if (reserva.error || automatico.error || version.error) throw new Error('No se pudo leer la reserva.');
  const piezas = reserva.data.flatMap((p): Pieza[] => {
    const comun = { id: p.id, aprobado: p.aprobado, usado: p.usado, autor: (p.perfiles as unknown as { nombre: string } | null)?.nombre ?? 'Alguien del equipo' };
    // una pieza dañada se ignora: nunca detiene a las demás
    if (p.tipo === 'foto') { const d = esquemaFoto.safeParse(p.datos); return d.success ? [{ ...comun, tipo: 'foto', datos: d.data }] : []; }
    const d = esquemaFrase.safeParse(p.datos);
    return d.success ? [{ ...comun, tipo: 'frase', datos: d.data }] : [];
  });
  const v = version.data && { id: version.data.id as number, publicado: version.data.publicado as string, contenido: esquemaContenido.parse(version.data.contenido) };
  return { piezas, activo: automatico.data.activo as boolean, version: v, ...(v ? elegir(v.contenido, piezas, automatico.data.turno) : { foto: null, frase: null, lugar: null }) };
}

const cuandoToca = (publicado: string) => enSantoDomingo.format(new Date(Date.parse(enSantoDomingo.format(new Date(publicado))) + DIAS * DIA + DIA / 2));

/** Para la página del panel. null: falta instalar la reserva en la base de datos. */
export async function leerReserva() {
  if (!(await conPermiso('editor'))) throw new Error('Sin permiso.');
  const r = await leer(await clienteSesion());
  if (!r) return null;
  const { version, piezas, activo, foto, frase } = r;
  const toca = version && cuandoToca(version.publicado);
  return {
    activo, foto, frase, puestas: version ? piezas.filter((p) => enLaWeb(version.contenido, p)).map((p) => p.id) : [],
    /** Fecha del cambio, o null si ya toca y ocurre en la próxima madrugada. */
    fecha: toca && toca > enSantoDomingo.format(new Date()) ? toca : null,
    hayVersion: !!version,
    fotos: piezas.filter((p) => p.tipo === 'foto'), frases: piezas.filter((p) => p.tipo === 'frase'),
  };
}

/** Hace el cambio si toca. La base de datos lo comprueba otra vez antes de publicar. */
export async function actualizarSola(db: SupabaseClient): Promise<boolean> {
  const r = await leer(db);
  if (!r?.activo || !r.version || (!r.foto && !r.frase)) return false;
  if (cuandoToca(r.version.publicado) > enSantoDomingo.format(new Date())) return false;
  const nuevo = structuredClone(r.version.contenido);
  // en el muro las fotos son de adorno: no llevan descripción
  if (r.foto) nuevo.muro[r.lugar[0]][r.lugar[1]] = { ...r.foto.datos, alt: '' };
  if (r.frase) nuevo.frase = r.frase.datos;
  const { data, error } = await db.rpc('publicar_automatico', {
    p_contenido: esquemaContenido.parse(nuevo), p_version: r.version.id, p_piezas: [r.foto?.id, r.frase?.id].filter((id) => id !== undefined),
  });
  if (error) throw new Error(`No se pudo publicar el cambio automático (${error.code}).`);
  return data !== null;
}
