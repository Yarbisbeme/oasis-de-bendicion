import 'server-only';
import type { Fila } from '@/contenido/registro';
import { conPermiso } from './sesion';
import { clienteSesion } from './supabase';

export const POR_PAGINA = 50;

/** Lo último que cambió el equipo. null: falta instalar el registro en la base de datos. */
export async function leerRegistro(desde?: number): Promise<{ filas: Fila[]; mas: boolean } | null> {
  if (!(await conPermiso('editor'))) return { filas: [], mas: false };
  let pedido = (await clienteSesion()).from('registro').select('id, cuando, nombre, area, campo, antes, despues').order('id', { ascending: false }).limit(POR_PAGINA + 1);
  if (desde && Number.isSafeInteger(desde)) pedido = pedido.lt('id', desde);
  const { data, error } = await pedido;
  if (error?.code === 'PGRST205') return null;
  if (error) throw new Error('No se pudo leer el registro.');
  return { filas: data.slice(0, POR_PAGINA), mas: data.length > POR_PAGINA };
}
