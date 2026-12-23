import { after } from 'next/server';
import { repartir } from '@/servidor/telefono';

export const dynamic = 'force-dynamic';

/** La llama la base de datos cuando hay avisos que mandar al teléfono (privado.reloj_avisos). No lleva clave: solo manda lo que ya espera, una sola vez. */
export function GET() {
  after(() => repartir());
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
