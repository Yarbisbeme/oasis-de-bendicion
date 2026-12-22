/** La sesión no se puede leer desde el navegador. */
export const OPCIONES_COOKIE = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production' && !process.env.SUPABASE_URL?.startsWith('http://127.0.0.1'),
  path: '/',
} as const;
