/* La app del panel. No guarda copias: el panel siempre se pide a internet. Pone una pantalla propia cuando no hay conexión y muestra los avisos que llegan al teléfono. */
const SIN_CONEXION = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f2f1ed"><title>Sin conexión</title><style>
body{margin:0;min-height:100dvh;display:grid;align-content:center;gap:18px;padding:24px max(6vw,24px);box-sizing:border-box;background:#f2f1ed;color:#141518;font:400 18px/1.45 Geist,system-ui,sans-serif}
h1{margin:0;font-size:clamp(40px,9vw,72px);font-weight:700;line-height:.92;letter-spacing:-.055em}p{margin:0;max-width:34ch;color:#5d5b57}
button{justify-self:start;min-height:48px;padding:0 22px;border:0;border-radius:6px;background:#1b2f86;color:#fff;font:500 16px system-ui,sans-serif;cursor:pointer}
</style></head><body><h1>Sin conexión</h1><p>El panel necesita internet. Cuando vuelva, se abre solo.</p><button type="button" onclick="location.reload()">Probar otra vez</button>
<script>addEventListener('online',()=>location.reload())</script></body></html>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => new Response(SIN_CONEXION, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});

/* Los avisos al teléfono (servidor/telefono.ts). Llegan aunque el panel esté cerrado. */
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { /* un aviso que no se entiende sale igual, sin texto */ }
  const hecho = self.registration.showNotification(m.titulo || 'Panel Oasis', {
    body: m.texto || '', tag: m.etiqueta, renotify: !!m.etiqueta, icon: '/img/icono-panel-192.png', badge: '/img/insignia-panel.png',
    lang: 'es', data: { enlace: m.enlace || '/panel' },
  });
  // el número sobre el icono de la app, donde se puede
  const numero = 'setAppBadge' in navigator && typeof m.sinLeer === 'number' ? navigator.setAppBadge(m.sinLeer).catch(() => {}) : null;
  // si el panel está abierto, que ponga la lista al día
  const avisar = self.clients.matchAll({ type: 'window' }).then((cs) => cs.forEach((c) => c.postMessage('avisos')));
  e.waitUntil(Promise.all([hecho, numero, avisar]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const destino = new URL(e.notification.data?.enlace || '/panel', self.location.origin);
  const enPanel = destino.origin === self.location.origin && destino.pathname.startsWith('/panel');
  e.waitUntil((async () => {
    if (enPanel) {
      // si el panel ya está abierto, va ahí en vez de abrir otro
      const abiertos = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const uno = abiertos.find((c) => new URL(c.url).pathname.startsWith('/panel'));
      if (uno) { await uno.focus(); return uno.navigate(destino.href).catch(() => self.clients.openWindow(destino.href)); }
    }
    return self.clients.openWindow(destino.href);
  })());
});
