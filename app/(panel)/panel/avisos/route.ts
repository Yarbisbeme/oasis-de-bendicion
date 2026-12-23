import { leerAvisos } from '@/servidor/avisos';
import { leerBandeja } from '@/servidor/notificaciones';
import { conPermiso } from '@/servidor/sesion';

/** Lo pregunta el panel cada minuto mientras está abierto: los avisos de quien lo tiene abierto y, a un administrador, quién espera que publique. */
export async function GET() {
  if (!(await conPermiso('editor'))) return Response.json(null, { status: 401 });
  const [pendientes, bandeja] = await Promise.all([leerAvisos(), leerBandeja()]);
  return Response.json({ pendientes, bandeja }, { headers: { 'Cache-Control': 'no-store' } });
}
