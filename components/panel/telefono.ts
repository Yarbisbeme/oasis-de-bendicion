'use client';

import { useCallback, useEffect, useState } from 'react';
import { APP } from '@/contenido/iglesia';
import { guardarAparato } from '@/app/(panel)/panel/acciones';

/**
 * Si este aparato puede recibir avisos y si ya los tiene.
 * no: este navegador no puede · instalar: iPhone o iPad, solo con el panel instalado · bloqueado: dijo que no en el permiso
 * apagado: puede, pero no los activó · activo: le llegan. null: todavía no se sabe.
 */
export type Telefono = 'no' | 'instalar' | 'bloqueado' | 'apagado' | 'activo';

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const instalada = () => matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone;

/** Cómo se llama este aparato en «Otros aparatos». */
export function nombreAparato() {
  const ua = navigator.userAgent;
  const cual = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Computadora';
  const nav = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return cual === 'iPhone' || cual === 'iPad' ? (instalada() ? `${cual}, la app` : cual) : nav ? `${cual}, ${nav}` : cual;
}

async function registro() {
  if (!('serviceWorker' in navigator)) return null;
  // la misma que pone la pantalla sin conexión
  await navigator.serviceWorker.register('/panel-sw.js', { scope: APP.inicio, updateViaCache: 'none' }).catch(() => null);
  return navigator.serviceWorker.ready;
}

async function averiguar(): Promise<Telefono> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return ios() && !instalada() ? 'instalar' : 'no';
  if (Notification.permission === 'denied') return 'bloqueado';
  const r = await registro();
  return (await r?.pushManager.getSubscription()) ? 'activo' : 'apagado';
}

const base64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

export function useTelefono(clave: string | null) {
  const [estado, setEstado] = useState<Telefono | null>(null), [error, setError] = useState('');
  const mirar = useCallback(() => { averiguar().then(setEstado, () => setEstado('no')); }, []);
  useEffect(() => { mirar(); }, [mirar]);

  /** Pide el permiso y le dice al servidor a dónde mandar. Tiene que ser al tocar un botón: si no, el navegador no pregunta. */
  const activar = useCallback(async () => {
    setError('');
    if (!clave) { setError('Falta poner las claves de los avisos en Vercel.'); return false; }
    try {
      if ((await Notification.requestPermission()) !== 'granted') { mirar(); return false; }
      const r = await registro();
      if (!r) throw new Error('sin registro');
      const antes = await r.pushManager.getSubscription();
      // con otras claves no sirve: se cambia por una nueva
      const vieja = antes && antes.options.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(antes.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== clave;
      if (vieja) await antes.unsubscribe();
      const sub = (!vieja && antes) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64(clave) }));
      const g = await guardarAparato(sub.toJSON(), nombreAparato());
      if (!g.ok) { await sub.unsubscribe().catch(() => {}); setError(g.error); mirar(); return false; }
      setEstado('activo');
      return true;
    } catch {
      setError('Este navegador no pudo activar los avisos. Inténtalo otra vez.');
      mirar();
      return false;
    }
  }, [clave, mirar]);

  /** Deja de recibir en este aparato. El servidor lo olvida en el próximo aviso, o enseguida con quitar. */
  const apagar = useCallback(async () => {
    const r = await registro(), sub = await r?.pushManager.getSubscription();
    const endpoint = sub?.endpoint ?? null;
    await sub?.unsubscribe().catch(() => {});
    setEstado('apagado');
    return endpoint;
  }, []);

  /** La dirección de este aparato, para reconocerlo en la lista. */
  const [endpoint, setEndpoint] = useState<string | null>(null);
  useEffect(() => {
    if (estado !== 'activo') { setEndpoint(null); return; }
    registro().then((r) => r?.pushManager.getSubscription()).then((s) => setEndpoint(s?.endpoint ?? null), () => {});
  }, [estado]);

  return { estado, error, activar, apagar, endpoint };
}
