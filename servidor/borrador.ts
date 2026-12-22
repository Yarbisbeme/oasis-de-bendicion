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

export type Version = { id: number; revision: number; publicado: string; autor: string };

export async function leerVersiones(): Promise<Version[]> {
  if (!(await conPermiso('editor'))) return [];
  const supabase = await clienteSesion();
  const { data, error } = await supabase.from('versiones').select('id, revision, publicado, perfiles(nombre)').order('id', { ascending: false }).limit(20);
  if (error) throw new Error('No se pudo leer el historial.');
  return data.map((v) => ({ id: v.id, revision: v.revision, publicado: v.publicado, autor: (v.perfiles as unknown as { nombre: string } | null)?.nombre ?? 'Alguien del equipo' }));
}
