import type { Metadata } from 'next';
import { Efectos } from '@/components/Efectos';
import { NuestraFe } from '@/components/NuestraFe';
import { leerPublicado } from '@/contenido';
import { NOMBRE } from '@/contenido/iglesia';
import { textosDe } from '@/contenido/textos';
import './fe.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = textosDe(await leerPublicado()), title = t.googleFeTitulo, description = t.googleFeTexto;
  return {
    title,
    description,
    alternates: { canonical: '/fe' },
    openGraph: {
      url: '/fe',
      siteName: NOMBRE,
      type: 'website',
      locale: 'es_DO',
      title,
      description,
      images: [{ url: '/img/compartir.jpg', width: 1200, height: 630 }],
    },
  };
}

export default async function PaginaFe() {
  return <><NuestraFe contenido={await leerPublicado()} /><Efectos /></>;
}
