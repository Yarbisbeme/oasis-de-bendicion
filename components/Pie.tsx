import { escalaPara } from '@/contenido/portada';
import { entreComillas, mapaDe, TEXTOS, type Textos } from '@/contenido/textos';
import { nombreRed } from '@/contenido/redes';
import type { Foto, Reunion } from '@/contenido/tipos';
import { Fragment, type CSSProperties } from 'react';

/** Pie de página. En el inicio la dirección ya aparece en Reuniones, así que solo la muestran las demás páginas. */
export function Pie({ t, logo, redes = [], reuniones, conDireccion = false }: { t: Textos; logo: Foto; redes?: string[]; reuniones: Reunion[]; conDireccion?: boolean }) {
  const llegar = <a href={mapaDe(t)} target="_blank" rel="noopener">{t.llegar} ↗</a>;
  const oro = t.pieDorado.trim(), corte = oro ? t.pieGrande.indexOf(oro) : -1;
  return (
    <footer className="band">
      <div className="wrap">
        <p className="giant" style={{ '--k': escalaPara(t.pieGrande, TEXTOS.pieGrande.de) } as CSSProperties}>{corte < 0 ? t.pieGrande : <>{t.pieGrande.slice(0, corte)}<em>{oro}</em>{t.pieGrande.slice(corte + oro.length)}</>}</p>
        {t.pieVerso && <p className="fverse">{entreComillas(t.pieVerso)} {t.pieRef && <span>{t.pieRef}</span>}</p>}
        <div className={conDireccion ? 'cols' : 'cols dos'}>
          {conDireccion && (
            <div><h3>{t.pieDonde}</h3><p>{t.calle}<br />{t.sector}</p>{llegar}</div>
          )}
          <div>
            <h3>{t.pieCuando}</h3>
            <dl>
              {reuniones.map((r) => (
                <Fragment key={r.dia}><dt>{r.dia}</dt><dd>{`${r.nombre}, ${r.hora}`}</dd></Fragment>
              ))}
            </dl>
            {!conDireccion && llegar}
          </div>
          <div>
            <h3>{t.escribenos}</h3>{t.piePregunta && <p>{t.piePregunta}</p>}
            <div className="redes">
              <a href={t.instagram} target="_blank" rel="noopener">{t.pieInstagram} ↗</a>
              {redes.map((u) => <a key={u} href={u} target="_blank" rel="noopener">{nombreRed(u)} ↗</a>)}
            </div>
          </div>
        </div>
        <div className="copy">
          <p className="logos">
            <img loading="lazy" src={logo.src} width={logo.ancho} height={logo.alto} alt="Ministerio Oasis de Bendición" />
            <b aria-hidden="true">+</b>
            <img loading="lazy" src="/img/iglesia-de-dios.png" width={200} height={200} alt="Iglesia de Dios" />
          </p>
          <span>{t.pieDerechos}</span>
        </div>
      </div>
    </footer>
  );
}
