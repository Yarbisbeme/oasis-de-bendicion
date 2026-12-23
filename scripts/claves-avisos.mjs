/* Crea las claves de los avisos al teléfono (VAPID). Se hace una sola vez: si cambian, cada persona tiene que activar los avisos otra vez.
   Uso: npm run claves-avisos. Copia las dos líneas en Vercel, en Settings › Environment Variables. */
import { createECDH } from 'node:crypto';

const par = createECDH('prime256v1');
par.generateKeys();
console.log(`VAPID_PUBLICA=${par.getPublicKey('base64url')}`);
console.log(`VAPID_PRIVADA=${par.getPrivateKey('base64url')}`);
console.log('\nLa privada no se comparte ni se sube a GitHub.');
