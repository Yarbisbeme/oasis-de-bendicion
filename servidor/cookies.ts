/** Marca los aparatos del equipo: la web no los cuenta en Métricas. No dice quién es. */
export const EQUIPO = 'oasis_equipo';

/** La sesión no se puede leer desde el navegador. */
export const OPCIONES_COOKIE = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production' && !process.env.SUPABASE_URL?.startsWith('http://127.0.0.1'),
  path: '/',
} as const;
