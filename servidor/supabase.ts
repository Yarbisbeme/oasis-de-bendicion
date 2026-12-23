import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { OPCIONES_COOKIE } from './cookies';

export const configurado = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);

/** Actúa como la persona que entró: la base de datos aplica sus permisos. */
export async function clienteSesion() {
  const tarro = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: OPCIONES_COOKIE,
    cookies: {
      getAll: () => tarro.getAll(),
      setAll: (nuevas) => {
        // al dibujar una página no se pueden escribir cookies; de eso se encarga proxy.ts
        try { for (const { name, value, options } of nuevas) tarro.set(name, value, { ...options, ...OPCIONES_COOKIE }); } catch {}
      },
    },
  });
}

/** Salta los permisos. Solo sirve para contar visitas, hacer el cambio automático de la semana, enviar a Instagram, borrar sus archivos temporales y, después de comprobar que lo pide un administrador, para crear cuentas, cambiar claves y listar los archivos de la copia. */
export function clienteServidor() {
  const clave = process.env.SUPABASE_SECRET_KEY;
  if (!clave) return null;
  return createClient(process.env.SUPABASE_URL!, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}
