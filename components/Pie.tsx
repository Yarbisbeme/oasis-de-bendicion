import { INSTAGRAM, MAPA } from '@/contenido/iglesia';
import type { Reunion } from '@/contenido/tipos';
import { Fragment } from 'react';

/** Pie de página. En el inicio la dirección ya aparece en Reuniones, así que solo la muestran las demás páginas. */
export function Pie({ reuniones, conDireccion = false }: { reuniones: Reunion[]; conDireccion?: boolean }) {
  const llegar = <a href={MAPA} target="_blank" rel="noopener">Cómo llegar ↗</a>;
  return (
    <footer className="band">
      <div className="wrap">
        <p className="giant">Vuelve a <em>casa</em></p>
        <p className="fverse">“Y cuando aún estaba lejos, lo vio su padre, y fue movido a misericordia.” <span>Lucas 15:20</span></p>
        <div className={conDireccion ? 'cols' : 'cols dos'}>
          {conDireccion && (
            <div><h3>Dónde</h3><p>Calle Principal 3B<br />Sabana Toro, San Cristóbal</p>{llegar}</div>
          )}
          <div>
            <h3>Cuándo</h3>
            <dl>
              {reuniones.map((r) => (
                <Fragment key={r.dia}><dt>{r.dia}</dt><dd>{`${r.nombre}, ${r.hora}`}</dd></Fragment>
              ))}
            </dl>
            {!conDireccion && llegar}
          </div>
          <div>
            <h3>Escríbenos</h3><p>¿Tienes preguntas o necesitas oración?</p>
            <a href={INSTAGRAM} target="_blank" rel="noopener">Instagram ↗</a>
          </div>
        </div>
        <div className="copy">
          <p className="logos">
            <img loading="lazy" src="/img/w/logo-m.webp" width={190} height={180} alt="Ministerio Oasis de Bendición" />
            <b aria-hidden="true">+</b>
            <img loading="lazy" src="/img/iglesia-de-dios.png" width={200} height={200} alt="Iglesia de Dios" />
          </p>
          <span>© 2026 Iglesia Cristiana Evangélica Oasis de Bendición II</span>
        </div>
      </div>
    </footer>
  );
}
