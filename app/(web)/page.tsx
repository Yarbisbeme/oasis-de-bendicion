import type { Metadata } from 'next';
import { Efectos } from '@/components/Efectos';
import { FotoWeb } from '@/components/FotoWeb';
import { Menu } from '@/components/Menu';
import { Ministerios } from '@/components/Ministerios';
import { Palabras, Titulo } from '@/components/Palabras';
import { Pie } from '@/components/Pie';
import { Portada } from '@/components/Portada';
import { leerContenido } from '@/contenido';
import { INSTAGRAM, MAPA, NOMBRE, PASTORES, SITIO } from '@/contenido/iglesia';
import { detalleHorario, resumenHorario } from '@/contenido/horario';
import type { Reunion } from '@/contenido/tipos';
import './inicio.css';

export async function generateMetadata(): Promise<Metadata> {
  const { reuniones } = await leerContenido();
  return {
  title: 'Oasis de Bendición II · Iglesia en Sabana Toro, San Cristóbal',
  description:
    `Nadie está demasiado lejos. Somos una iglesia cristiana en Sabana Toro, San Cristóbal. Reuniones: ${resumenHorario(reuniones)} Calle Principal 3B.`,
  alternates: { canonical: '/' },
  openGraph: {
    url: '/',
    siteName: NOMBRE,
    type: 'website',
    locale: 'es_DO',
    title: 'Oasis de Bendición II · Nadie está demasiado lejos',
    description: 'Iglesia Oasis de Bendición II · Calle Principal 3B, Sabana Toro, San Cristóbal.',
    images: [{ url: '/img/compartir.jpg', width: 1200, height: 630 }],
  },
  };
}

const datosBuscadores = (reuniones: Reunion[]) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Church',
      '@id': `${SITIO}/#iglesia`,
      name: 'Iglesia Cristiana Evangélica Oasis de Bendición II',
      alternateName: [NOMBRE, 'Ministerio Oasis de Bendición'],
      url: `${SITIO}/`,
      logo: `${SITIO}/img/icono-512.png`,
      image: `${SITIO}/img/compartir.jpg`,
      description:
        `Iglesia cristiana evangélica en Sabana Toro, San Cristóbal. ${detalleHorario(reuniones)}`,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Calle Principal 3B, Sabana Toro',
        addressLocality: 'San Cristóbal',
        addressCountry: 'DO',
      },
      hasMap: MAPA,
      founder: PASTORES.map((name) => ({ '@type': 'Person', name })),
      sameAs: [INSTAGRAM],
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

const MARQUESINA = ['Esperanza', 'Perdón', 'Familia', 'Palabra', 'Adoración', 'Restauración'];
const flecha = <span className="arrow">↗</span>;

export default async function Inicio() {
  const { muro, paneles, reuniones, ministerios, familia } = await leerContenido();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosBuscadores(reuniones)).replace(/</g, '\\u003c') }} />
      <Menu
        inicio="#inicio"
        visita="#reuniones"
        enlaces={[
          { texto: 'Reuniones', href: '#reuniones' },
          { texto: 'Nosotros', href: '#nosotros' },
          { texto: 'Ministerios', href: '#ministerios' },
          { texto: 'Nuestra fe', href: '/fe' },
        ]}
      />
      <main>
        <Portada muro={muro} reuniones={reuniones} />

        <div className="marq" role="img" aria-label="Esperanza, perdón, familia, Palabra, adoración y restauración">
          <div aria-hidden="true">{[...MARQUESINA, ...MARQUESINA].map((p, i) => <span key={i}>{p}</span>)}</div>
        </div>

        <section className="band statement" id="nosotros">
          <div className="wrap">
            <p data-light="">
              <Palabras efecto="luz" texto="No tienes que arreglar tu vida para venir. " />
              <em><Palabras efecto="luz" texto="Ven, y deja que Dios la restaure." /></em>
              <Palabras efecto="luz" texto=" Todos aquí llegamos con una historia, y Jesús nos encontró en medio de ella." />
            </p>
            <span className="rule" aria-hidden="true" />
          </div>
        </section>

        <section className="hz" data-hz="">
          <div className="hz-track">
            {paneles.map((p, i) => (
              <div className="panel" key={i}>
                <figure className="shot"><FotoWeb foto={p.foto} sizes="(max-width:760px) 92vw,45vw" perezosa /></figure>
                <div className="box"><h2>{p.titulo}</h2><p>{p.texto}</p><span className="ref">{p.ref}</span></div>
              </div>
            ))}
          </div>
        </section>

        <section className="band" id="reuniones">
          <div className="wrap">
            <div className="rows-head">
              <div><Titulo texto="Te guardamos un lugar" /></div>
              <p className="salmo" data-reveal="">“Porque mejor es un día en tus atrios que mil fuera de ellos.” <span>Salmo 84:10</span></p>
            </div>
            <ul className="rows">
              {reuniones.map((r) => (
                <li key={r.dia}>
                  <a href={MAPA} target="_blank" rel="noopener" data-img={r.foto}>
                    <span className="d">{r.dia}</span><span className="t">{`${r.nombre}, ${r.hora}`}</span><span className="arrow" aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="place" data-reveal="">
              <div><p className="label">Dónde estamos</p><address>Calle Principal 3B,<br />Sabana Toro, San Cristóbal</address></div>
              <div className="acts">
                <a className="btn light" href={MAPA} target="_blank" rel="noopener">Cómo llegar <span className="ar" aria-hidden="true">↗</span></a>
                <a className="btn line" href={INSTAGRAM} target="_blank" rel="noopener">Escríbenos</a>
              </div>
            </div>
          </div>
        </section>
        <div className="peek" aria-hidden="true"><img alt="" /></div>

        {/* la Biblia se abre en Mateo 28 */}
        <section className="band verse dark" id="versiculo" data-b="verse">
          <canvas id="bible" aria-hidden="true" />
          <div className="v-top"><h2>Por esto existimos</h2></div>
          <div className="v-ref">
            <blockquote className="scripture">“Por tanto, id, y haced discípulos a todas las naciones… y he aquí yo estoy con vosotros todos los días, hasta el fin del mundo.”</blockquote>
            <cite className="ref">Mateo 28:18-20</cite>
          </div>
        </section>

        <section className="band familia">
          <div className="wrap">
            <div>
              <Titulo texto="Aquí tienes familia" />
              <p className="lead" style={{ marginTop: 28 }} data-reveal="">Abuelos, padres, jóvenes y niños que oran juntos, se cuidan y crecen en la Palabra. Siempre hay espacio para uno más.</p>
              <p className="scripture" style={{ marginTop: 24 }} data-reveal="">“¡Mirad cuán bueno y cuán delicioso es habitar los hermanos juntos en armonía!”</p>
              <span className="ref">Salmo 133:1</span>
              <p className="firma" data-reveal=""><small>Pastores</small><b>{PASTORES.join(' y ')}</b></p>
            </div>
            <div className="pics">
              <figure className="shot big" data-parallax=""><FotoWeb foto={familia.grande} perezosa /></figure>
              <figure className="shot small"><FotoWeb foto={familia.pequena} perezosa /></figure>
            </div>
          </div>
        </section>

        <Ministerios ministerios={ministerios} />

        <section className="band" style={{ background: 'var(--plaster)' }}>
          <div className="wrap">
            <div className="steps-head">
              <div><Titulo texto="Da el primer paso" /></div>
              <p className="lead" data-reveal="">No tienes que resolverlo todo hoy. Empieza por uno.</p>
            </div>
            <div className="steps" data-reveal="">
              <a className="step" href="#reuniones"><small>Ven un domingo</small><h3>Visítanos</h3><span className="go">Ver horarios {flecha}</span></a>
              <a className="step" href="/fe"><small>Lo que creemos</small><h3>Nuestra fe</h3><span className="go">Leer {flecha}</span></a>
              <a className="step" href="#ministerios"><small>Sirve con nosotros</small><h3>Un ministerio</h3><span className="go">Explorar {flecha}</span></a>
              <a className="step" href={INSTAGRAM}><small>Mantente cerca</small><h3>Síguenos</h3><span className="go">Instagram {flecha}</span></a>
            </div>
          </div>
        </section>
      </main>
      <Pie reuniones={reuniones} />
      <Efectos ministerios={ministerios} />
    </>
  );
}
