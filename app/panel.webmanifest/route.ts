import type { MetadataRoute } from 'next';
import { APP } from '@/contenido/iglesia';

export const dynamic = 'force-static';

/** Solo lo enlazan las páginas del panel: la web de la iglesia no ofrece instalarse. */
const manifiesto: MetadataRoute.Manifest = {
  id: APP.inicio, name: APP.nombre, short_name: APP.corto, description: APP.descripcion, lang: 'es-DO',
  start_url: APP.inicio, scope: APP.inicio, display: 'standalone',
  background_color: APP.fondo, theme_color: APP.fondo,
  icons: [
    { src: '/img/icono-panel-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/img/icono-panel-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/img/icono-panel-recortable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

export const GET = () => Response.json(manifiesto, { headers: { 'Content-Type': 'application/manifest+json' } });
