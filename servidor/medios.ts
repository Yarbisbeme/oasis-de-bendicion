import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CUBO_IG, portadaDe, type MedioIG } from '@/contenido/instagram';

/* Los archivos de Instagram son temporales: Instagram los descarga al publicar y se queda con su copia.
   Aquí solo se toca ese cubo. Las fotos de la web están en otro y no se borran nunca. */

const TROZO = 1000, DIA = 86400000;
const NOMBRES = new RegExp(`/storage/v1/object/public/${CUBO_IG}/([\\w-]+\\.\\w+)`, 'g');
/** Busca en todo el dato, sin depender de su forma: un campo nuevo o dañado nunca hace borrar de más. */
const archivosDe = (x: unknown) => [...(JSON.stringify(x) ?? '').matchAll(NOMBRES)].map((m) => m[1]);

/** Los archivos que todavía hacen falta: todos los de lo que no ha salido y la miniatura de lo publicado. */
async function enUso(db: SupabaseClient) {
  const usados = new Set<string>();
  // por id y no por posición: si alguien quita una mientras tanto, no se salta ninguna
  for (let ultimo = 0; ;) {
    const { data, error } = await db.from('instagram').select('id, estado, medios').gt('id', ultimo).order('id').limit(TROZO);
    if (error) throw new Error(`no se pudieron leer las publicaciones (${error.code})`);
    if (!data.length) return usados;
    for (const f of data) for (const a of archivosDe(f.estado === 'publicada' && f.medios?.[0] ? portadaDe(f.medios[0] as MedioIG) : f.medios)) usados.add(a);
    ultimo = data.at(-1)!.id;
  }
}

async function borrar(db: SupabaseClient, nombres: string[]) {
  for (let i = 0; i < nombres.length; i += TROZO) {
    const { error } = await db.storage.from(CUBO_IG).remove(nombres.slice(i, i + TROZO));
    if (error) throw new Error('el almacén no los borró');
  }
}

/** Borra lo de una publicación que ya salió o que se quitó. Si falla no pasa nada: lo recoge la tarea diaria. */
export async function borrarDe(db: SupabaseClient, medios: unknown) {
  try {
    const suyos = archivosDe(medios);
    if (!suyos.length) return;
    const usados = await enUso(db);
    await borrar(db, [...new Set(suyos)].filter((a) => !usados.has(a)));
  } catch (e) { console.error('Archivos de Instagram, borrar:', e instanceof Error ? e.message : e); }
}

/** La tarea diaria: borra lo que nadie usa. Espera un día para no llevarse lo que alguien está subiendo ahora mismo. */
export async function barrer(db: SupabaseClient) {
  try {
    const viejos: string[] = [];
    for (let i = 0; ;) {
      const { data, error } = await db.storage.from(CUBO_IG).list('', { limit: TROZO, offset: i, sortBy: { column: 'name', order: 'asc' } });
      if (error) throw new Error('no se pudo leer la lista');
      if (!data.length) break;
      // sin fecha no se sabe si es viejo: se deja
      viejos.push(...data.filter((a) => a.id && a.created_at && Date.now() - Date.parse(a.created_at) > DIA).map((a) => a.name));
      i += data.length;
    }
    if (!viejos.length) return;
    // después de la lista: así cuenta también lo que se guardó mientras se leía
    const usados = await enUso(db);
    await borrar(db, viejos.filter((a) => !usados.has(a)));
  } catch (e) { console.error('Archivos de Instagram, limpiar:', e instanceof Error ? e.message : e); }
}
