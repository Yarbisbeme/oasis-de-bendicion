import 'server-only';
import { leerPublicado } from '@/contenido';
import { esquemaContenido } from '@/contenido/esquema';
import type { Contenido } from '@/contenido/tipos';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

export type Borrador = { contenido: Contenido; revision: number; actualizado: string | null };

/** El borrador, solo para el equipo. Si aún no hay, parte de lo publicado. */
export async function leerBorrador(): Promise<Borrador | null> {
  if (!(await conPermiso('editor'))) return null;
  const supabase = await clienteSesion();
  const { data, error } = await supabase.from('borrador').select('contenido, revision, actualizado').single();
  if (error) throw new Error('No se pudo leer el borrador.');
  return {
    contenido: data.contenido ? esquemaContenido.parse(data.contenido) : await leerPublicado(),
    revision: data.revision,
    actualizado: data.actualizado,
  };
}

export type Version = { id: number; revision: number; publicado: string; autor: string; automatica: boolean };

export async function leerVersiones(): Promise<Version[]> {
  if (!(await conPermiso('editor'))) return [];
  const supabase = await clienteSesion();
  const pedir = (campos: string) => supabase.from('versiones').select(campos).order('id', { ascending: false }).limit(20).overrideTypes<{ id: number; revision: number; publicado: string; automatica?: boolean; perfiles: { nombre: string } | null }[], { merge: false }>();
  let { data, error } = await pedir('id, revision, publicado, automatica, perfiles(nombre)');
  // la base todavía no tiene la reserva instalada
  if (error?.code === '42703') ({ data, error } = await pedir('id, revision, publicado, perfiles(nombre)'));
  if (error || !data) throw new Error('No se pudo leer el historial.');
  return data.map((v) => ({ id: v.id, revision: v.revision, publicado: v.publicado, automatica: !!v.automatica, autor: v.automatica ? 'Automático' : v.perfiles?.nombre ?? 'Alguien del equipo' }));
}
