import 'server-only';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

/** El último aviso que mandó un editor. */
export type Aviso = { creado: string; revision: number; atendido: boolean; publicado: boolean };
/** Uno en espera, como lo ve un administrador. */
export type AvisoPendiente = { id: number; nombre: string; partes: string; creado: string };

/** Los que esperan a un administrador. Si no se pueden leer, el panel sigue igual. */
export async function leerAvisos(): Promise<AvisoPendiente[]> {
  if (!(await conPermiso('admin'))) return [];
  const { data, error } = await (await clienteSesion()).from('avisos').select('id, partes, creado, perfiles(nombre)').is('atendido', null).order('id')
    .overrideTypes<{ id: number; partes: string; creado: string; perfiles: { nombre: string } | null }[], { merge: false }>();
  // PGRST205: todavía no están instalados
  if (error && error.code !== 'PGRST205') console.error('No se pudieron leer los avisos:', error.code);
  return (data ?? []).map((a) => ({ id: a.id, partes: a.partes, creado: a.creado, nombre: a.perfiles?.nombre ?? 'Alguien del equipo' }));
}

export async function miAviso(id: string): Promise<Aviso | null> {
  const { data } = await (await clienteSesion()).from('avisos').select('creado, revision, atendido, publicado').eq('quien', id).order('id', { ascending: false }).limit(1).maybeSingle();
  return data && { ...data, atendido: !!data.atendido };
}
