'use client';

import dynamic from 'next/dynamic';
import type { Logos } from '@/contenido/logo';
import { formatoDe, type Formato, type Hoja } from '@/contenido/plantillas';
import './editor.css';

const Lienzo = dynamic(() => import('./Lienzo').then((m) => m.Lienzo), { ssr: false, loading: () => <span className="ds-cargando" /> });

/** Un diseño en pequeño, tal como queda. Se dibuja a "ancho" y ocupa el lugar que tenga. */
export const Miniatura = ({ p, formato, ancho, logos }: { p: Hoja; formato: Formato; ancho: number; logos: Logos }) => (
  <span className="ds-hoja" style={{ aspectRatio: `1080/${formatoDe(formato).alto}` }} aria-hidden="true"><Lienzo p={p} formato={formato} ancho={ancho} logos={logos} /></span>
);
