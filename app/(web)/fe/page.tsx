import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { Efectos } from '@/components/Efectos';
import { FotoWeb } from '@/components/FotoWeb';
import { Menu } from '@/components/Menu';
import { Titulo } from '@/components/Palabras';
import { Pie } from '@/components/Pie';
import { leerPublicado } from '@/contenido';
import { vigentes } from '@/contenido/actividades';
import { logoDe } from '@/contenido/logo';
import { NOMBRE } from '@/contenido/iglesia';
import { escalaPara } from '@/contenido/portada';
import { TEXTOS, textosDe } from '@/contenido/textos';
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

const lista = (textos: string[]) => textos.map((x, i) => <li key={i}>{x}</li>);

export default async function NuestraFe() {
  const contenido = await leerPublicado(), { fe, reuniones } = contenido, t = textosDe(contenido);
  return (
    <>
      <Menu t={t} logo={logoDe(contenido)} actividades={vigentes(contenido.actividades).length > 0} />
      <main>
        <section className="band fhero dark">
          <figure><FotoWeb foto={fe.foto} prioridad /></figure>
          <div className="wrap"><div className="txt" style={{ '--k': escalaPara(t.feTitulo, TEXTOS.feTitulo.de) } as CSSProperties}>
            <Titulo como="h1" texto={t.feTitulo} />
            <p className="lead">{t.feTexto}</p>
            <p className="past"><small>{t.feRotulo}</small><b>{t.pastores}</b></p>
          </div></div>
        </section>

        <section className="band">
          <div className="wrap">
            <Titulo texto={t.rumboTitulo} />
            <div className="mvg">
              <article className="w" data-reveal=""><h3>{t.mision}</h3><p>{t.misionTexto}</p>{t.misionRef && <span className="ref">{t.misionRef}</span>}</article>
              <article data-reveal=""><h3>{t.vision}</h3><p>{t.visionTexto}</p></article>
            </div>
          </div>
        </section>

        <section className="band alt">
          <div className="wrap split"><div><h2>{t.valoresTitulo}</h2></div><ul className="chips">{lista(fe.valores)}</ul></div>
        </section>
        <section className="band">
          <div className="wrap split"><div><h2>{t.credoTitulo}</h2></div><ol className="credo">{lista(fe.credo)}</ol></div>
        </section>
        <section className="band alt">
          <div className="wrap split"><div><h2>{t.principiosTitulo}</h2></div><ul className="chips">{lista(fe.principios)}</ul></div>
        </section>
      </main>
      <Pie t={t} logo={logoDe(contenido)} redes={contenido.redes} reuniones={reuniones} conDireccion />
      <Efectos />
    </>
  );
}
