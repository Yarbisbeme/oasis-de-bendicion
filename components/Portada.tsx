import { Fragment, type CSSProperties } from 'react';
import { renglones } from '@/contenido/portada';
import { esVideo, type Medio, type Reunion, type TextoPortada } from '@/contenido/tipos';
import { FotoWeb } from './FotoWeb';

const SIZES = '(max-width:860px) 50vw,(max-aspect-ratio:1/1) 50vw,21vw';
/* las tres que se ven primero en el muro, por columna y posición */
const PRIMERAS = new Set(['0-0', '0-1', '1-2']);

/** Corre antes de que cargue React, para que nadie vea el horario cambiar. */
function scriptProxima(reuniones: Reunion[]) {
  const datos = reuniones.map((r) => [r.diaSemana, r.minutos, r.nombre === 'Culto' ? r.hora : `${r.nombre}, ${r.hora}`]);
  return `{const S=${JSON.stringify(datos).replace(/</g, '\\u003c')},D=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
/* hora de Santo Domingo: UTC-4 todo el año */
const n=new Date(Date.now()-144e5),d=n.getUTCDay(),m=n.getUTCHours()*60+n.getUTCMinutes();
const b=S.map(([w,t,l])=>{let k=(w-d+7)%7;if(k===0&&m>t+30)k=7;return{k,w,l};}).sort((a,b)=>a.k-b.k)[0];
if(b)document.getElementById('nextSvc').textContent=(b.k===0?'Hoy':b.k===1?'Mañana':D[b.w])+', '+b.l;}`;
}

export function Portada({ texto, proxima, muro, reuniones }: { texto: TextoPortada; proxima: string; muro: Medio[][]; reuniones: Reunion[] }) {
  const primera = reuniones[0], { lineas, escala } = renglones(texto);
  return (
    <section className="hero" id="inicio">
      <div className="wall" aria-hidden="true">
        {muro.map((columna, c) => (
          <div className="wcol" key={c}>
            {columna.map((m, f) =>
              esVideo(m) ? (
                <video key={f} id="heroVid" data-src={m.video} muted loop playsInline preload="none" poster={m.poster} />
              ) : (
                <FotoWeb key={f} foto={m} sizes={SIZES} prioridad={PRIMERAS.has(`${c}-${f}`)} perezosa={c === 2} />
              ),
            )}
          </div>
        ))}
      </div>
      <div className="wrap">
        <h1 style={{ '--k': escala } as CSSProperties}>
          {lineas.map((l, i) => <Fragment key={i}>{i > 0 && ' '}<span className="l"><span>{l.antes}{l.oro && <em>{l.oro}</em>}{l.despues}</span></span></Fragment>)}
        </h1>
        <p className="say">{texto.subtitulo}</p>
        <p className="next"><span>{proxima.replace(/:$/, '')}: <b id="nextSvc" suppressHydrationWarning>{primera && `${primera.dia}, ${primera.hora}`}</b></span></p>
        <script dangerouslySetInnerHTML={{ __html: scriptProxima(reuniones) }} />
      </div>
    </section>
  );
}
