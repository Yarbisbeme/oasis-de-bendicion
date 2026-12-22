import type { Metadata } from 'next';
import { Efectos } from '@/components/Efectos';
import { FotoWeb } from '@/components/FotoWeb';
import { Menu } from '@/components/Menu';
import { Titulo } from '@/components/Palabras';
import { Pie } from '@/components/Pie';
import { leerContenido } from '@/contenido';
import { vigentes } from '@/contenido/actividades';
import { NOMBRE, PASTORES } from '@/contenido/iglesia';
import './fe.css';

const title = 'Nuestra fe · Oasis de Bendición II';
const description =
  'En qué creemos en Oasis de Bendición II, iglesia cristiana evangélica pentecostal en Sabana Toro, San Cristóbal: nuestra misión, visión y declaración de fe.';

export const metadata: Metadata = {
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

const lista = (textos: string[]) => textos.map((t) => <li key={t}>{t}</li>);

export default async function NuestraFe() {
  const { fe, reuniones, actividades } = await leerContenido();
  return (
    <>
      <Menu
        inicio="/"
        visita="/#reuniones"
        enlaces={[
          { texto: 'Nosotros', href: '/#nosotros' },
          { texto: 'Reuniones', href: '/#reuniones' },
          ...(vigentes(actividades).length ? [{ texto: 'Actividades', href: '/#actividades' }] : []),
          { texto: 'Ministerios', href: '/#ministerios' },
          { texto: 'Nuestra fe', href: '/fe', actual: true },
        ]}
      />
      <main>
        <section className="band fhero dark">
          <figure><FotoWeb foto={fe.foto} prioridad /></figure>
          <div className="wrap"><div className="txt">
            <Titulo como="h1" texto="Nuestra fe" />
            <p className="lead">Somos una comunidad de fe comprometida con Jesucristo, fundamentada en la Santa Palabra de Dios, guiada por el Espíritu Santo y con fundamentos pentecostales.</p>
            <p className="past"><small>Pastores fundadores</small><b>{PASTORES.join(' y ')}</b></p>
          </div></div>
        </section>

        <section className="band">
          <div className="wrap">
            <Titulo texto="Hacia dónde vamos" />
            <div className="mvg">
              <article className="w" data-reveal=""><h3>Misión</h3><p>Cumplir con la gran comisión según Mateo 28:18-20. Lograr que el ministerio de la Iglesia Oasis de Bendición II alcance una amplia formación bíblica, teológica y pastoral, a los fines que pueda responder a las demandas de su ministerio.</p><span className="ref">Mateo 28:18-20</span></article>
              <article data-reveal=""><h3>Visión</h3><p>Ser una iglesia cristocéntrica de influencia en Villa Sabana Toro y zonas aledañas, atenta a las necesidades de sus miembros y de la comunidad, mediante ministerios dinámicos de evangelización y discipulado.</p></article>
            </div>
          </div>
        </section>

        <section className="band alt">
          <div className="wrap split"><div><h2>Doce valores</h2></div><ul className="chips">{lista(fe.valores)}</ul></div>
        </section>
        <section className="band">
          <div className="wrap split"><div><h2>Lo que creemos</h2></div><ol className="credo">{lista(fe.credo)}</ol></div>
        </section>
        <section className="band alt">
          <div className="wrap split"><div><h2>Catorce principios</h2></div><ul className="chips">{lista(fe.principios)}</ul></div>
        </section>
      </main>
      <Pie reuniones={reuniones} conDireccion />
      <Efectos />
    </>
  );
}
