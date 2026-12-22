/* Las redes que se pueden poner en el pie de la web. Se reconocen por su dirección: nadie tiene que escribir el nombre. */

const REDES: [nombre: string, sitios: string[]][] = [
  ['Facebook', ['facebook.com', 'fb.com', 'fb.me']],
  ['YouTube', ['youtube.com', 'youtu.be']],
  ['WhatsApp', ['whatsapp.com', 'wa.me']],
  ['TikTok', ['tiktok.com']],
  ['Instagram', ['instagram.com']],
  ['Threads', ['threads.net', 'threads.com']],
  ['X', ['x.com', 'twitter.com']],
  ['Telegram', ['t.me', 'telegram.me']],
  ['Spotify', ['spotify.com']],
];
export const NOMBRES_REDES = REDES.map(([n]) => n);
export const MAX_REDES = 6;

/** "Facebook", "YouTube"… o null si la dirección no es de una red conocida. */
export function nombreRed(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.port || (u.pathname === '/' && !u.search)) return null;
  return REDES.find(([, sitios]) => sitios.some((s) => u.hostname === s || u.hostname.endsWith(`.${s}`)))?.[0] ?? null;
}
