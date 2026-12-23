import type { Metadata } from 'next';
import { Efectos } from '@/components/Efectos';
import { Inicio } from '@/components/Inicio';
import { leerPublicado } from '@/contenido';
import { detalleHorario, resumenHorario } from '@/contenido/horario';
import { NOMBRE, SITIO } from '@/contenido/iglesia';
import { portadaDe } from '@/contenido/portada';
import { mapaDe, personas, textosDe, type Textos } from '@/contenido/textos';
import type { Reunion } from '@/contenido/tipos';
import './inicio.css';

export async function generateMetadata(): Promise<Metadata> {
  const contenido = await leerPublicado(), { reuniones } = contenido, titulo = portadaDe(contenido).titulo, t = textosDe(contenido);
  return {
  title: t.googleTitulo,
  description:
    `${titulo}${/[.!?…]$/.test(titulo) ? '' : '.'} ${t.googleTexto} Reuniones: ${resumenHorario(reuniones)} ${t.calle}.`,
  alternates: { canonical: '/' },
  openGraph: {
    url: '/',
    siteName: NOMBRE,
    type: 'website',
    locale: 'es_DO',
    title: `Oasis de Bendición II · ${titulo}`,
    description: t.googleCompartir,
    images: [{ url: '/img/compartir.jpg', width: 1200, height: 630 }],
  },
  };
}

/** "Sabana Toro, San Cristóbal" → sector y ciudad por separado. */
const partes = (sector: string) => { const p = sector.split(','), ciudad = p.pop()!.trim(); return { sector: p.join(',').trim(), ciudad }; };

const datosBuscadores = (reuniones: Reunion[], t: Textos, redes: string[] = []) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Church',
      '@id': `${SITIO}/#iglesia`,
      name: 'Iglesia Cristiana Evangélica Oasis de Bendición II',
      alternateName: [NOMBRE, 'Ministerio Oasis de Bendición'],
      url: `${SITIO}/`,
      logo: `${SITIO}/img/icono-o-512.png`,
      image: `${SITIO}/img/compartir.jpg`,
      description:
        `Iglesia cristiana evangélica en ${t.sector}. ${detalleHorario(reuniones)}`,
      address: {
        '@type': 'PostalAddress',
        streetAddress: [t.calle, partes(t.sector).sector].filter(Boolean).join(', '),
        addressLocality: partes(t.sector).ciudad,
        addressCountry: 'DO',
      },
      hasMap: mapaDe(t),
      founder: personas(t.pastores).map((name) => ({ '@type': 'Person', name })),
      sameAs: [t.instagram, ...redes],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITIO}/#web`,
      url: `${SITIO}/`,
      name: NOMBRE,
      inLanguage: 'es-DO',
      publisher: { '@id': `${SITIO}/#iglesia` },
    },
  ],
});

export default async function PaginaInicio() {
  const contenido = await leerPublicado(), t = textosDe(contenido);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosBuscadores(contenido.reuniones, t, contenido.redes)).replace(/</g, '\\u003c') }} />
      <Inicio contenido={contenido} />
      <Efectos ministerios={contenido.ministerios} visor={{ siguiente: t.siguiente, salir: t.salir }} />
    </>
  );
}
