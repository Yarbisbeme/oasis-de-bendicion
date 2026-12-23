import { revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { ETIQUETA, leerPublicado } from '@/contenido';
import { terminoAyer } from '@/contenido/actividades';
import { publicarProgramadas } from '@/servidor/instagram';
import { barrer } from '@/servidor/medios';
import { recordar } from '@/servidor/recordatorios';
import { actualizarSola } from '@/servidor/reserva';
import { clienteServidor } from '@/servidor/supabase';
import { repartir } from '@/servidor/telefono';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Vercel la llama una vez al día (vercel.json), a las 5:00 a. m. de Santo Domingo. No lleva clave porque no hace falta: si no toca un cambio, llamarla no hace nada. */
export async function GET() {
  const responde = (cambio: boolean, status = 200) => Response.json({ cambio }, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  // las vistas previas comparten la base con la web real
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return responde(false);
  const db = clienteServidor();
  if (!db) return responde(false);
  // por si el reloj de la base falló. No depende de lo demás
  after(() => Promise.all([publicarProgramadas().catch(() => {}), barrer(db)]));
  try {
    const cambio = await actualizarSola(db);
    // una actividad que terminó ayer sale de la página guardada aunque nadie publique
    if (cambio || terminoAyer((await leerPublicado()).actividades)) revalidateTag(ETIQUETA, { expire: 0 });
    // los avisos de la mañana: actividades que se acercan, permisos por vencer y la Reserva
    after(async () => {
      await recordar(db, await leerPublicado(), cambio).catch((e) => console.error('Avisos de la mañana:', e instanceof Error ? e.message : e));
      await repartir(db);
    });
    return responde(cambio);
  } catch (e) {
    console.error('Cambio automático:', e instanceof Error ? e.message : e);
    return responde(false, 500);
  }
}
