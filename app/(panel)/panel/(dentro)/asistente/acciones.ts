'use server';

import { esquemaPedido, esquemaPerfil, perfilDe, type Perfil, type Tarjeta, type TipoPedido } from '@/contenido/asistente';
import { preguntar, type Respuesta } from '@/servidor/asistente';
import { conPermiso } from '@/servidor/sesion';
import { clienteSesion } from '@/servidor/supabase';

/* Como las demás acciones del panel: cada una comprueba quién llama y qué manda. */

const SIN_SESION = 'Tu sesión terminó o no tienes permiso. Entra otra vez.';

export async function pedirAlAsistente(tipo: TipoPedido, texto: string, tarjeta?: Tarjeta): Promise<Respuesta> {
  if (!(await conPermiso('editor'))) return { ok: false, error: SIN_SESION };
  const leido = esquemaPedido.safeParse({ tipo, texto, tarjeta });
  if (!leido.success) return { ok: false, error: leido.error.issues[0].message };
  return preguntar(leido.data.tipo, leido.data.texto, leido.data.tarjeta);
}

/** Si otra persona guardó antes, devuelve lo suyo para juntarlo: nadie pierde lo que escribió. */
type Guardado = { ok: true; revision: number } | { ok: false; error: string; otro?: { perfil: Perfil; revision: number } };

export async function guardarPerfil(perfil: Perfil, revision: number): Promise<Guardado> {
  if (!(await conPermiso('editor'))) return { ok: false, error: SIN_SESION };
  const leido = esquemaPerfil.safeParse(perfil);
  if (!leido.success) return { ok: false, error: leido.error.issues[0].message };
  if (!Number.isInteger(revision)) return { ok: false, error: 'Vuelve a cargar la página.' };
  // los vacíos no se guardan: así la IA no recibe títulos sin nada debajo
  const limpio = Object.fromEntries(Object.entries(leido.data).filter(([, v]) => v));
  const base = await clienteSesion();
  const { data, error } = await base.from('asistente').update({ perfil: limpio }).eq('id', 1).eq('revision', revision).select('revision').maybeSingle();
  if (error) return { ok: false, error: 'No se pudo guardar. Inténtalo otra vez.' };
  if (!data) {
    const { data: otro } = await base.from('asistente').select('perfil, revision').eq('id', 1).maybeSingle();
    return otro ? { ok: false, error: '', otro: { perfil: perfilDe(otro.perfil), revision: otro.revision } } : { ok: false, error: 'No se pudo guardar. Inténtalo otra vez.' };
  }
  return { ok: true, revision: data.revision };
}
