import { leerAvisos } from '@/servidor/avisos';

/** Lo pregunta el panel de un administrador mientras lo tiene abierto. A los demás no les cuenta nada. */
export async function GET() {
  return Response.json(await leerAvisos());
}
