import 'server-only';
import type { Mios } from '@/contenido/campos';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

export type MiosGuardados = Mios & { actualizado: string | null };
/** Quién cambió por última vez cada campo desde que se publicó, como lo anotó el registro. */
export type Autor = { quien: string | null; nombre: string; cuando: string };

/** Lo que esta persona tiene sin avisar. null: falta instalar los borradores de cada quien; el panel sigue como antes. */
export async function leerMios(): Promise<MiosGuardados | null> {
  const yo = await conPermiso('editor');
  if (!yo) return null;
  const { data, error } = await (await clienteSesion()).from('mis_cambios').select('cambios, bases, actualizado').eq('quien', yo.id).maybeSingle();
  if (error) {
    if (error.code !== 'PGRST205') console.error('No se pudo leer lo de cada quien:', error.code);
    return null;
  }
  return data ? { cambios: data.cambios ?? {}, bases: data.bases ?? {}, actualizado: data.actualizado } : { cambios: {}, bases: {}, actualizado: null };
}

/** Lo último que cambió cada campo del contenido, desde la última vez que se publicó. Si no se puede leer, no se dice quién. */
export async function leerAutores(): Promise<Record<string, Autor>> {
  if (!(await conPermiso('editor'))) return {};
  const supabase = await clienteSesion();
  const { data: v } = await supabase.from('versiones').select('publicado').order('id', { ascending: false }).limit(1).maybeSingle();
  let pedido = supabase.from('registro').select('quien, nombre, campo, cuando').eq('area', 'contenido').neq('campo', 'publicado').order('id', { ascending: false }).limit(300);
  if (v?.publicado) pedido = pedido.gt('cuando', v.publicado);
  const { data, error } = await pedido;
  if (error || !data) return {};
  const r: Record<string, Autor> = {};
  for (const f of data) r[f.campo] ??= { quien: f.quien, nombre: f.nombre, cuando: f.cuando };
  return r;
}
