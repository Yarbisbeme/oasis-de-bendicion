import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { EQUIPO, OPCIONES_COOKIE } from './servidor/cookies';

/** Renueva la sesión del panel. Los permisos se comprueban en cada página y acción, y otra vez en la base de datos. */
export async function proxy(pedido: NextRequest) {
  let respuesta = NextResponse.next({ request: pedido });
  const url = process.env.SUPABASE_URL, clave = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (url && clave) {
    const supabase = createServerClient(url, clave, {
      cookieOptions: OPCIONES_COOKIE,
      cookies: {
        getAll: () => pedido.cookies.getAll(),
        setAll: (nuevas) => {
          for (const { name, value } of nuevas) pedido.cookies.set(name, value);
          respuesta = NextResponse.next({ request: pedido });
          for (const { name, value, options } of nuevas) respuesta.cookies.set(name, value, { ...options, ...OPCIONES_COOKIE });
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    // el aparato donde alguien del equipo abre el panel queda marcado, para no contarlo en Métricas aunque cierre la sesión
    if (data?.claims) respuesta.cookies.set(EQUIPO, '1', { ...OPCIONES_COOKIE, maxAge: 400 * 24 * 60 * 60 });
  }
  respuesta.headers.set('Cache-Control', 'private, no-store');
  respuesta.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return respuesta;
}

export const config = { matcher: '/panel/:path*' };
