import type { Metadata } from 'next';
import { Actividades } from '@/components/Actividades';
import { Efectos } from '@/components/Efectos';
import { FotoWeb } from '@/components/FotoWeb';
import { Menu } from '@/components/Menu';
import { Frases } from '@/components/Frases';
import { portadaDe } from '@/contenido/portada';
import { frasesDe } from '@/contenido/frases';
import { Ministerios } from '@/components/Ministerios';
import { Palabras, Titulo } from '@/components/Palabras';
import { Pie } from '@/components/Pie';
import { Portada } from '@/components/Portada';
import { leerPublicado } from '@/contenido';
import { logoDe } from '@/contenido/logo';
import { NOMBRE, SITIO } from '@/contenido/iglesia';
import { entreComillas, mapaDe, personas, renglonesDe, textosDe, type Textos } from '@/contenido/textos';
import { vigentes } from '@/contenido/actividades';
import { detalleHorario, resumenHorario } from '@/contenido/horario';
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
      logo: `${SITIO}/img/icono-512.png`,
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

/** Con pocas palabras se repiten, para que la cinta llene la pantalla. */
function cinta(palabras: string[]) {
  let c = palabras;
  while (c.join('').length < 40 || c.length % 2) c = [...c, ...palabras];
  return c;
}
const flecha = <span className="arrow">↗</span>;

export default async function Inicio() {
  const contenido = await leerPublicado(), { muro, paneles, reuniones, ministerios, familia } = contenido;
  const t = textosDe(contenido), mapa = mapaDe(t), palabras = renglonesDe(t.marquesina);
  const actividades = vigentes(contenido.actividades);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosBuscadores(reuniones, t, contenido.redes)).replace(/</g, '\\u003c') }} />
      <Menu t={t} logo={logoDe(contenido)} enInicio actividades={actividades.length > 0} />
      <main>
        <Portada texto={portadaDe(contenido)} proxima={t.proxima} muro={muro} reuniones={reuniones} />

        <div className="marq" role="img" aria-label={palabras.join(', ')}>
          <div aria-hidden="true">{[...cinta(palabras), ...cinta(palabras)].map((p, i) => <span key={i}>{p}</span>)}</div>
        </div>

        <section className="band statement" id="nosotros">
          <div className="wrap">
            <Frases frases={frasesDe(contenido)} />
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
              <div><Titulo texto={t.reunionesTitulo} /></div>
              {t.reunionesVerso && <p className="salmo" data-reveal="">{entreComillas(t.reunionesVerso)} {t.reunionesRef && <span>{t.reunionesRef}</span>}</p>}
            </div>
            <ul className="rows">
              {reuniones.map((r) => (
                <li key={r.dia}>
                  <a href={mapa} target="_blank" rel="noopener" data-img={r.foto}>
                    <span className="d">{r.dia}</span><span className="t">{`${r.nombre}, ${r.hora}`}</span><span className="arrow" aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="place" data-reveal="">
              <div><p className="label">{t.donde}</p><address>{t.calle},<br />{t.sector}</address></div>
              <div className="acts">
                <a className="btn light" href={mapa} target="_blank" rel="noopener">{t.llegar} <span className="ar" aria-hidden="true">↗</span></a>
                <a className="btn line" href={t.instagram} target="_blank" rel="noopener">{t.escribenos}</a>
              </div>
            </div>
          </div>
        </section>
        <div className="peek" aria-hidden="true"><img alt="" /></div>

        {/* la Biblia se abre en Mateo 28 */}
        <section className="band verse dark" id="versiculo" data-b="verse">
          <canvas id="bible" aria-hidden="true" />
          <div className="v-top"><h2>{t.versiculoTitulo}</h2></div>
          {/* si la Biblia 3D no puede dibujarse, queda este libro cerrado en su lugar */}
          <svg className="v-libro" viewBox="0 0 240 300" aria-hidden="true">
            <defs>
              <linearGradient id="libroTapa" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#2a3672" />
                <stop offset="1" stopColor="#141c45" />
              </linearGradient>
              <linearGradient id="libroHojas" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#efe8d6" />
                <stop offset="1" stopColor="#cfc4a8" />
              </linearGradient>
            </defs>
            <ellipse cx="124" cy="286" rx="104" ry="9" fill="#000" opacity=".35" />
            <path d="M32 18h176a10 10 0 0 1 10 10v244a8 8 0 0 1-8 8H38z" fill="url(#libroHojas)" />
            <path d="M40 274h168M40 270h170M40 266h171" stroke="#b9ad8e" strokeWidth=".8" />
            <rect x="22" y="10" width="190" height="258" rx="9" fill="url(#libroTapa)" />
            <rect x="22" y="10" width="12" height="258" rx="6" fill="#0f1536" opacity=".55" />
            <rect x="44" y="26" width="154" height="226" rx="4" fill="none" stroke="#d9a936" strokeWidth="1.6" opacity=".9" />
            <path d="M121 70v74M98 94h46" stroke="#d9a936" strokeWidth="9" strokeLinecap="square" />
            <text x="121" y="186" textAnchor="middle" fill="#d9a936" style={{ font: '600 17px var(--serif)', letterSpacing: '.14em' }}>SANTA BIBLIA</text>
            <path d="M150 266v30l6-6 6 6v-30z" fill="#b4351b" />
          </svg>
          <div className="v-ref">
            <blockquote className="scripture">{entreComillas(t.versiculoTexto)}</blockquote>
            <cite className="ref">{t.versiculoRef}</cite>
          </div>
        </section>

        <section className="band familia">
          <div className="wrap">
            <div>
              <Titulo texto={t.familiaTitulo} />
              {t.familiaTexto && <p className="lead" style={{ marginTop: 28 }} data-reveal="">{t.familiaTexto}</p>}
              {t.familiaVerso && <p className="scripture" style={{ marginTop: 24 }} data-reveal="">{entreComillas(t.familiaVerso)}</p>}
              {t.familiaVerso && t.familiaRef && <span className="ref">{t.familiaRef}</span>}
              <p className="firma" data-reveal=""><small>{t.pastoresRotulo}</small><b>{t.pastores}</b></p>
            </div>
            <div className="pics">
              <figure className="shot big" data-parallax=""><FotoWeb foto={familia.grande} perezosa /></figure>
              <figure className="shot small"><FotoWeb foto={familia.pequena} perezosa /></figure>
            </div>
          </div>
        </section>

        {actividades.length > 0 && <Actividades actividades={actividades} rotulo={t.actividadesRotulo} verso={t.actividadesVerso && entreComillas(t.actividadesVerso)} cita={t.actividadesRef} />}

        <Ministerios t={t} ministerios={ministerios} />

        <section className="band" style={{ background: 'var(--plaster)' }}>
          <div className="wrap">
            <div className="steps-head">
              <div><Titulo texto={t.pasosTitulo} /></div>
              {t.pasosTexto && <p className="lead" data-reveal="">{t.pasosTexto}</p>}
            </div>
            <div className="steps" data-reveal="">
              <a className="step" href="#reuniones"><small>{t.paso1Arriba}</small><h3>{t.paso1}</h3><span className="go">{t.paso1Ir} {flecha}</span></a>
              <a className="step" href="/fe"><small>{t.paso2Arriba}</small><h3>{t.paso2}</h3><span className="go">{t.paso2Ir} {flecha}</span></a>
              <a className="step" href="#ministerios"><small>{t.paso3Arriba}</small><h3>{t.paso3}</h3><span className="go">{t.paso3Ir} {flecha}</span></a>
              <a className="step" href={t.instagram}><small>{t.paso4Arriba}</small><h3>{t.paso4}</h3><span className="go">{t.paso4Ir} {flecha}</span></a>
            </div>
          </div>
        </section>
      </main>
      <Pie t={t} logo={logoDe(contenido)} redes={contenido.redes} reuniones={reuniones} />
      <Efectos ministerios={ministerios} visor={{ siguiente: t.siguiente, salir: t.salir }} />
    </>
  );
}
