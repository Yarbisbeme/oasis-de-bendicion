import { draftMode } from 'next/headers';
import { conPermiso } from '@/servidor/sesion';

/** Abre la web con el borrador. Es un POST con recarga completa: los efectos de la web se inician una vez por carga. */
export async function POST() {
  const permitido = await conPermiso('editor');
  if (permitido) (await draftMode()).enable();
  return new Response(null, { status: 303, headers: { Location: permitido ? '/' : '/panel/entrar' } });
}

export const GET = () => new Response(null, { status: 303, headers: { Location: '/panel' } });
