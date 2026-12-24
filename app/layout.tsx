import type { Metadata, Viewport } from 'next';
import { EB_Garamond, Geist } from 'next/font/google';
import type { ReactNode } from 'react';
import { NOMBRE, SITIO } from '@/contenido/iglesia';

const titulo = Geist({ subsets: ['latin'], variable: '--letra-titulo', display: 'swap' });
const versiculo = EB_Garamond({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--letra-versiculo', display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  openGraph: {
    siteName: NOMBRE,
    type: 'website',
    locale: 'es_DO',
    images: [{ url: '/img/compartir.jpg', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image' },
  // el navegador guarda estos archivos varios días: si cambian con el mismo nombre, sube el número para que se pidan de nuevo
  // en la pestaña va la O; en la app y en la pantalla de inicio, el logo con el «II». El panel pone los suyos, de MIOB, en su layout
  icons: {
    icon: [{ url: '/favicon.ico?v=2', sizes: 'any' }, { url: '/img/icono-o-192.png', type: 'image/png', sizes: '192x192' }],
    apple: '/apple-touch-icon.png?v=4',
  },
  manifest: '/site.webmanifest?v=4',
};

export const viewport: Viewport = { themeColor: '#121316' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${titulo.variable} ${versiculo.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
