import 'server-only';
import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SITIO } from '@/contenido/iglesia';
import { clienteServidor } from './supabase';

/* Los avisos al teléfono: Web Push, el estándar que usan Chrome, Safari y Firefox. Cada aviso va cifrado para ese aparato
   (RFC 8291) y firmado con las claves VAPID de la iglesia (RFC 8292), así que el servicio de cada navegador no puede leerlo
   ni nadie más puede mandarlos. Las claves se crean una vez con `npm run claves-avisos` y van en Vercel. */

const b64 = (b: Buffer) => b.toString('base64url');
const de64 = (s: string) => Buffer.from(s, 'base64url');

/** La pública se le da al navegador al activar los avisos. null: falta ponerlas en Vercel. */
export const clavePublica = () => process.env.VAPID_PUBLICA?.trim() || null;

function firmante() {
  const publica = clavePublica(), privada = process.env.VAPID_PRIVADA?.trim();
  if (!publica || !privada) return null;
  const p = de64(publica);
  if (p.length !== 65 || de64(privada).length !== 32) return null;
  const clave = createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: privada, x: b64(p.subarray(1, 33)), y: b64(p.subarray(33)) }, format: 'jwk' });
  const vistos = new Map<string, { jwt: string; hasta: number }>();
  /** Dice que el aviso viene de la iglesia. Sirve 12 horas para ese servicio. */
  return (endpoint: string) => {
    const aud = new URL(endpoint).origin, ya = vistos.get(aud);
    if (ya && ya.hasta > Date.now() + 60000) return `vapid t=${ya.jwt}, k=${publica}`;
    const hasta = Date.now() + 12 * 3600000;
    const cuerpo = `${b64(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))}.${b64(Buffer.from(JSON.stringify({ aud, exp: Math.floor(hasta / 1000), sub: SITIO })))}`;
    const jwt = `${cuerpo}.${b64(sign('sha256', Buffer.from(cuerpo), { key: clave, dsaEncoding: 'ieee-p1363' }))}`;
    vistos.set(aud, { jwt, hasta });
    return `vapid t=${jwt}, k=${publica}`;
  };
}

const hmac = (clave: Buffer, ...datos: Buffer[]) => { const h = createHmac('sha256', clave); for (const d of datos) h.update(d); return h.digest(); };

/** Cifra el aviso para ese aparato (aes128gcm). Solo él tiene la clave para abrirlo. */
export function cifrar(texto: string, p256dh: string, auth: string) {
  const suya = de64(p256dh), secreto = de64(auth), sal = randomBytes(16), propia = createECDH('prime256v1');
  const mia = propia.generateKeys();
  const compartido = propia.computeSecret(suya);
  const ikm = hmac(hmac(secreto, compartido), Buffer.from('WebPush: info\0'), suya, mia, Buffer.from([1]));
  const prk = hmac(sal, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])).subarray(0, 12);
  const c = createCipheriv('aes-128-gcm', cek, nonce);
  // 2: es el último y único trozo
  const cifrado = Buffer.concat([c.update(Buffer.concat([Buffer.from(texto), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const tam = Buffer.alloc(4);
  tam.writeUInt32BE(4096);
  return Buffer.concat([sal, tam, Buffer.from([mia.length]), mia, cifrado]);
}

export type Aparato = { id: number; endpoint: string; p256dh: string; auth: string };
export type Mensaje = { titulo: string; texto: string; enlace: string; etiqueta: string; sinLeer: number };

/** true: el aparato ya no existe (desinstaló la app o quitó el permiso) y hay que olvidarlo. */
async function mandar(firma: (e: string) => string, a: Aparato, m: Mensaje, urgente: boolean): Promise<'bien' | 'olvidar' | 'mal'> {
  try {
    const r = await fetch(a.endpoint, {
      method: 'POST',
      headers: {
        Authorization: firma(a.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
        // si el teléfono está apagado, el servicio lo guarda un día
        TTL: '86400', Urgency: urgente ? 'high' : 'normal',
      },
      body: new Uint8Array(cifrar(JSON.stringify(m), a.p256dh, a.auth)),
      cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    if (r.status === 404 || r.status === 410) return 'olvidar';
    if (!r.ok) console.error('Aviso al teléfono:', r.status, new URL(a.endpoint).host);
    return r.ok ? 'bien' : 'mal';
  } catch (e) {
    console.error('Aviso al teléfono:', e instanceof Error ? e.name : 'desconocido', new URL(a.endpoint).host);
    return 'mal';
  }
}

const URGENTES = ['aviso', 'ig_aprobar', 'ig_fallo', 'fb_fallo', 'permiso', 'prueba'];

/** Manda lo que espera. Cada aviso se toma una sola vez, así que llamarla de más no repite nada. */
export async function repartir(db: SupabaseClient | null = clienteServidor()) {
  if (!db) return;
  const firma = firmante();
  const { data, error } = await db.rpc('tomar_envios');
  // PGRST202: los avisos todavía no están instalados
  if (error) { if (error.code !== 'PGRST202') console.error('No se pudieron tomar los avisos:', error.code); return; }
  const filas = data as { id: number; para: string; tipo: string; titulo: string; texto: string; enlace: string; clave: string; sin_leer: number }[];
  // sin claves no suena nada, pero se ven en el panel igual
  if (!firma || !filas.length) return;
  const { data: aparatos } = await db.from('aparatos').select('id, quien, endpoint, p256dh, auth').in('quien', [...new Set(filas.map((f) => f.para))]);
  const olvidar: number[] = [], usados: number[] = [];
  await Promise.all(filas.flatMap((f) => (aparatos ?? []).filter((a) => a.quien === f.para).map(async (a) => {
    const m: Mensaje = { titulo: f.titulo, texto: f.texto, enlace: f.enlace, etiqueta: `${f.tipo}:${f.clave}`, sinLeer: f.sin_leer };
    const como = await mandar(firma, a, m, URGENTES.includes(f.tipo));
    (como === 'olvidar' ? olvidar : como === 'bien' ? usados : []).push(a.id);
  })));
  await Promise.all([
    olvidar.length && db.from('aparatos').delete().in('id', olvidar),
    usados.length && db.from('aparatos').update({ usado: new Date().toISOString() }).in('id', [...new Set(usados)]),
  ]);
}
