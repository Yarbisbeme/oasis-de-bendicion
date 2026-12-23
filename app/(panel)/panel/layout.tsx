import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { letras } from './letras';
import './panel.css';
import '@/components/puertas.css';
import '@/components/actividades.css';
import './escenas.css';
import '@/components/panel/fluido.css';

export const metadata: Metadata = { title: 'Panel · Oasis de Bendición II', robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#121316' };

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <div className={`panel-app ${letras}`}>{children}</div>;
}
