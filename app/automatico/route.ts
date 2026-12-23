import { revalidateTag } from 'next/cache';
import { ETIQUETA, leerPublicado } from '@/contenido';
import { terminoAyer } from '@/contenido/actividades';
import { renovarPermiso } from '@/servidor/instagram';
import { actualizarSola } from '@/servidor/reserva';
import { clienteServidor } from '@/servidor/supabase';

export const dynamic = 'force-dynamic';

/** Vercel la llama una vez al día (vercel.json), a las 5:00 a. m. de Santo Domingo. No lleva clave porque no hace falta: si no toca un cambio, llamarla no hace nada. */
export async function GET() {
  const responde = (cambio: boolean, status = 200) => Response.json({ cambio }, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  // las vistas previas comparten la base con la web real
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return responde(false);
  const db = clienteServidor();
  if (!db) return responde(false);
  // no depende de lo demás: si falla, lo anota y se intenta mañana
  await renovarPermiso(db);
  try {
    const cambio = await actualizarSola(db);
    // una actividad que terminó ayer sale de la página guardada aunque nadie publique
    if (cambio || terminoAyer((await leerPublicado()).actividades)) revalidateTag(ETIQUETA, { expire: 0 });
    return responde(cambio);
  } catch (e) {
    console.error('Cambio automático:', e instanceof Error ? e.message : e);
    return responde(false, 500);
  }
}
