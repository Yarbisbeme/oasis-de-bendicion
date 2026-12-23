import 'server-only';
import { GRUPOS, type Grupo, type Notificacion } from '@/contenido/avisos';
import type { Persona } from './sesion';
import { clienteSesion } from './supabase';

export type Bandeja = { lista: Notificacion[]; nuevas: number };
export type Ajustes = { telefono: Record<Grupo, boolean>; desde: number; hasta: number; aparatos: { id: number; nombre: string; endpoint: string; creado: string }[] };

const CUANTAS = 30;

/** Los últimos de esa persona. null: los avisos todavía no están instalados en la base. */
export async function leerBandeja(): Promise<Bandeja | null> {
  const db = await clienteSesion();
  const [lista, nuevas] = await Promise.all([
    db.from('notificaciones').select('id, tipo, titulo, texto, enlace, creado, leido').order('id', { ascending: false }).limit(CUANTAS),
    db.from('notificaciones').select('id', { count: 'exact', head: true }).is('leido', null),
  ]);
  if (lista.error) {
    // PGRST205: todavía no están instalados
    if (lista.error.code !== 'PGRST205') console.error('No se pudieron leer los avisos:', lista.error.code);
    return null;
  }
  return { lista: lista.data.map((n) => ({ ...n, leido: !!n.leido })), nuevas: nuevas.count ?? 0 };
}

export async function leerAjustes(yo: Persona): Promise<Ajustes | null> {
  const db = await clienteSesion();
  const [a, aparatos] = await Promise.all([
    db.from('ajustes_avisos').select('telefono, silencio_desde, silencio_hasta').eq('quien', yo.id).maybeSingle(),
    db.from('aparatos').select('id, nombre, endpoint, creado').order('id'),
  ]);
  if (a.error || aparatos.error) return null;
  const elegido = (a.data?.telefono ?? {}) as Partial<Record<Grupo, boolean>>;
  return {
    telefono: Object.fromEntries(GRUPOS.map((g) => [g.id, elegido[g.id] ?? g.porDefecto])) as Record<Grupo, boolean>,
    desde: a.data?.silencio_desde ?? 22, hasta: a.data?.silencio_hasta ?? 7, aparatos: aparatos.data,
  };
}
