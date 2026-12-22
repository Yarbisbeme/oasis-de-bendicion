/* Crea el primer administrador. Uso: npm run admin -- correo@ejemplo.com "Nombre Apellido" */
import { randomInt } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const [correo, nombre] = process.argv.slice(2);
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secreta } = process.env;
if (!url || !secreta) throw new Error('Faltan SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local.');
if (!correo?.includes('@') || !nombre) throw new Error('Uso: npm run admin -- correo@ejemplo.com "Nombre Apellido"');

const db = createClient(url, secreta, { auth: { persistSession: false } });
const clave = Array.from({ length: 14 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');
const { data, error } = await db.auth.admin.createUser({ email: correo, password: clave, email_confirm: true });
if (error) throw error;
const { error: malPerfil } = await db.from('perfiles').insert({ id: data.user.id, nombre, correo, rol: 'admin' });
if (malPerfil) {
  await db.auth.admin.deleteUser(data.user.id);
  throw malPerfil;
}
console.log(`Listo. ${nombre} entra en /panel con ${correo} y esta clave temporal: ${clave}`);
