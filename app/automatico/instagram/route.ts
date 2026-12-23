import { after } from 'next/server';
import { publicarProgramadas } from '@/servidor/instagram';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** La llama la base de datos cuando llega la hora de una publicación (privado.reloj_instagram). No lleva clave: solo sale lo que un administrador programó, y una sola vez. */
export function GET() {
  // las vistas previas comparten la base con la web real
  if (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production') after(publicarProgramadas);
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
