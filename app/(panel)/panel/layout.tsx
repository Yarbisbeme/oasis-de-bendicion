import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { PREVIO_INSTALAR } from '@/components/panel/instalable';
import { SinConexion } from '@/components/panel/Instalar';
import { APP } from '@/contenido/iglesia';
import { letras } from './letras';
import './panel.css';
import '@/components/puertas.css';
import '@/components/actividades.css';
import './escenas.css';
import '@/components/panel/fluido.css';

export const metadata: Metadata = {
  title: 'Panel · Oasis de Bendición II', robots: { index: false, follow: false },
  icons: { icon: { url: '/img/icono-panel-pestana.png', type: 'image/png', sizes: '96x96' }, apple: '/img/icono-panel-apple.png' },
  manifest: '/panel.webmanifest', appleWebApp: { capable: true, title: APP.corto, statusBarStyle: 'default' },
};
export const viewport: Viewport = { themeColor: APP.fondo };

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: PREVIO_INSTALAR }} />
      <div className={`panel-app ${letras}`}>{children}</div>
      <SinConexion />
    </>
  );
}
