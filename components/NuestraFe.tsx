import type { CSSProperties } from 'react';
import { FotoWeb } from '@/components/FotoWeb';
import { Menu } from '@/components/Menu';
import { Titulo } from '@/components/Palabras';
import { Pie } from '@/components/Pie';
import { vigentes } from '@/contenido/actividades';
import { logoDe } from '@/contenido/logo';
import { escalaPara } from '@/contenido/portada';
import { TEXTOS, textosDe } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';

const lista = (textos: string[]) => textos.map((x, i) => <li key={i}>{x}</li>);

/** La página Nuestra fe. Igual que Inicio, la dibujan la web y el panel. */
export function NuestraFe({ contenido }: { contenido: Contenido }) {
  const { fe, reuniones } = contenido, t = textosDe(contenido);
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
          <div className="wrap split"><div><Titulo quieto texto={t.valoresTitulo} /></div><ul className="chips">{lista(fe.valores)}</ul></div>
        </section>
        <section className="band">
          <div className="wrap split"><div><Titulo quieto texto={t.credoTitulo} /></div><ol className="credo">{lista(fe.credo)}</ol></div>
        </section>
        <section className="band alt">
          <div className="wrap split"><div><Titulo quieto texto={t.principiosTitulo} /></div><ul className="chips">{lista(fe.principios)}</ul></div>
        </section>
      </main>
      <Pie t={t} logo={logoDe(contenido)} redes={contenido.redes} reuniones={reuniones} conDireccion />
    </>
  );
}
