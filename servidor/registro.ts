import 'server-only';
import type { Fila } from '@/contenido/registro';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

export const POR_PAGINA = 50;

/** Las secciones por las que se puede mirar el registro. */
export const AREAS = { contenido: 'Contenido', disenos: 'Diseños', instagram: 'Instagram', reserva: 'Reserva', asistente: 'Asistente', equipo: 'Equipo' } as const;
export type Area = keyof typeof AREAS;
export type Filtro = { quien?: string; area?: Area };

/** Lo último que cambió el equipo. null: falta instalar el registro en la base de datos. */
export async function leerRegistro(desde?: number, filtro: Filtro = {}): Promise<{ filas: Fila[]; mas: boolean } | null> {
  if (!(await conPermiso('editor'))) return { filas: [], mas: false };
  const supabase = await clienteSesion();
  const pedir = (campos: string) => {
    let q = supabase.from('registro').select(campos).order('id', { ascending: false }).limit(POR_PAGINA + 1);
    if (desde && Number.isSafeInteger(desde)) q = q.lt('id', desde);
    if (filtro.quien && /^[0-9a-f-]{36}$/.test(filtro.quien)) q = q.eq('quien', filtro.quien);
    if (filtro.area && filtro.area in AREAS) q = q.eq('area', filtro.area);
    return q.overrideTypes<Fila[], { merge: false }>();
  };
  let { data, error } = await pedir('id, cuando, quien, nombre, area, campo, antes, despues, nota');
  // la base todavía no tiene las notas de cada aviso
  if (error?.code === '42703') ({ data, error } = await pedir('id, cuando, quien, nombre, area, campo, antes, despues'));
  if (error?.code === 'PGRST205') return null;
  if (error || !data) throw new Error('No se pudo leer el registro.');
  return { filas: data.slice(0, POR_PAGINA), mas: data.length > POR_PAGINA };
}
