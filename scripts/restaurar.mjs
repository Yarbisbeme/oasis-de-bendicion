/* Restaura una copia de seguridad en una base nueva. Uso: npm run restaurar -- carpeta-de-la-copia */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const carpeta = process.argv[2];
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secreta } = process.env;
if (!url || !secreta) throw new Error('Faltan SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local.');
if (!carpeta) throw new Error('Uso: npm run restaurar -- carpeta-de-la-copia (ya descomprimida)');

const db = createClient(url, secreta, { auth: { persistSession: false } });
const bien = ({ data, error }) => { if (error) throw error; return data; };
const TIPOS = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };

let texto = await readFile(join(carpeta, 'copia.json'), 'utf8');
const anterior = JSON.parse(texto);
if (anterior.formato !== 1) throw new Error('Esta copia es de otra versión del panel.');
// nunca encima de una web en uso: para eso está el historial del panel
if (bien(await db.from('versiones').select('id').limit(1)).length) throw new Error('Esta base ya tiene publicaciones. Solo se restaura en una base nueva.');

// las fotos pasan a la dirección de la base nueva
for (const [antes, cubo] of [[anterior.medios, 'medios'], [anterior.medios_instagram, 'instagram']]) {
  // las copias viejas no tienen lo de Instagram aparte
  if (antes) texto = texto.replaceAll(antes, db.storage.from(cubo).getPublicUrl('').data.publicUrl.replace(/\/*$/, '/'));
}
const copia = JSON.parse(texto);

let n = 0;
for (const { nombre, peso, cubo = 'medios' } of copia.archivos) {
  const ext = /^[\w-]+\.(webp|jpg|png|mp4|mov|webm)$/.exec(nombre)?.[1];
  if (!ext || !['medios', 'instagram'].includes(cubo)) throw new Error(`Archivo inesperado en la copia: ${nombre}`);
  const bytes = await readFile(join(carpeta, cubo, nombre));
  if (bytes.length !== peso) throw new Error(`El archivo ${nombre} está incompleto.`);
  bien(await db.storage.from(cubo).upload(nombre, bytes, { contentType: TIPOS[ext], cacheControl: '31536000', upsert: true }));
  console.log(`Archivo ${++n} de ${copia.archivos.length}`);
}
for (let i = 0; i < copia.visitas.length; i += 500) bien(await db.from('visitas').upsert(copia.visitas.slice(i, i + 500)));
bien(await db.from('borrador').update({ contenido: copia.borrador }).eq('id', 1));
// si un intento anterior quedó a medias, no se repite
if (copia.reserva?.length && !bien(await db.from('reserva').select('id').limit(1)).length) bien(await db.from('reserva').insert(copia.reserva));
if (copia.instagram?.length && !bien(await db.from('instagram').select('id').limit(1)).length) bien(await db.from('instagram').insert(copia.instagram));
if (copia.plantillas?.length && !bien(await db.from('plantillas').select('id').limit(1)).length) bien(await db.from('plantillas').insert(copia.plantillas));
if (copia.asistente) bien(await db.from('asistente').update({ perfil: copia.asistente }).eq('id', 1));
// al final: así, si algo falla antes, se puede volver a intentar
if (copia.versiones.length) bien(await db.from('versiones').insert(copia.versiones));
console.log(`Listo: ${copia.versiones.length} publicaciones, ${n} archivos y ${copia.visitas.length} sumas de visitas. La web puede tardar hasta una hora en mostrarlo.`);
