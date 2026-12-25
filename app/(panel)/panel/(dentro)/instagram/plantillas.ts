'use server';

import { alDia } from '@/servidor/aldia';
import { z } from 'zod';
import type { Plantilla } from '@/contenido/plantillas';
import { esquemaPlantilla, MAX_GUARDADAS } from '@/servidor/plantillas';
import { conPermiso } from '@/servidor/sesion';
import { clienteSesion } from '@/servidor/supabase';

/* Como las demás acciones del panel: cada una comprueba quién llama y qué manda. */

const SIN_SESION = 'Tu sesión terminó o no tienes permiso. Entra otra vez.';
type Hecho<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export async function guardarPlantilla(plantilla: Plantilla): Promise<Hecho<{ id: number }>> {
  if (!(await conPermiso('editor'))) return { ok: false, error: SIN_SESION };
  const leido = esquemaPlantilla.safeParse(plantilla);
  if (!leido.success) return { ok: false, error: leido.error.issues[0].message };
  const base = await clienteSesion(), { nombre, ...datos } = leido.data;
  const { count } = await base.from('plantillas').select('id', { count: 'exact', head: true });
  if ((count ?? 0) >= MAX_GUARDADAS) return { ok: false, error: `Ya hay ${MAX_GUARDADAS} plantillas guardadas. Borra alguna que no uses.` };
  const { data, error } = await base.from('plantillas').insert({ nombre, datos }).select('id').single();
  if (error) return { ok: false, error: 'No se pudo guardar la plantilla. Revisa tu conexión.' };
  alDia();
  return { ok: true, id: data.id };
}

export async function borrarPlantilla(id: number): Promise<Hecho> {
  if (!(await conPermiso('editor'))) return { ok: false, error: SIN_SESION };
  const { data, error } = await (await clienteSesion()).from('plantillas').delete().eq('id', z.number().int().parse(id)).select('id');
  if (error || !data.length) return { ok: false, error: 'No se pudo borrar. Un editor solo borra las plantillas que guardó.' };
  alDia();
  return { ok: true };
}
