import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { clienteSesion, configurado } from './supabase';

export type Persona = { id: string; nombre: string; correo: string; rol: 'admin' | 'editor'; debeCambiarClave: boolean };

/** Quién está pidiendo esto, o null. Consulta a Supabase cada vez: quitarle el acceso a alguien surte efecto al momento. */
export const quienEs = cache(async (): Promise<Persona | null> => {
  if (!configurado()) return null;
  const supabase = await clienteSesion();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('perfiles').select('nombre, correo, rol, debe_cambiar_clave').eq('id', user.id).maybeSingle();
  return data && { id: user.id, nombre: data.nombre, correo: data.correo, rol: data.rol, debeCambiarClave: data.debe_cambiar_clave };
});

/** Para las páginas del panel. */
export async function exigirEquipo(): Promise<Persona> {
  const persona = await quienEs();
  if (!persona) redirect('/panel/entrar');
  if (persona.debeCambiarClave) redirect('/panel/clave');
  return persona;
}

/** Para las acciones: no redirige, devuelve null si no tiene permiso. */
export async function conPermiso(rol: 'editor' | 'admin'): Promise<Persona | null> {
  const persona = await quienEs();
  return persona && !persona.debeCambiarClave && (rol === 'editor' || persona.rol === 'admin') ? persona : null;
}
