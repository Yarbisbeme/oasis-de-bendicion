'use client';

import { useState, type CSSProperties } from 'react';
import { colorLibre, escalaNombre, estiloColor, type Color } from '@/contenido/colores';
import { conCantidad, sinCantidad, TEXTOS, textosDe } from '@/contenido/textos';
import { esVideo, MAX_MINISTERIOS, MIN_MINISTERIOS, type Contenido, type Foto, type Ministerio } from '@/contenido/tipos';
import { ElegirColor } from './ElegirColor';
import { Hueco } from './Hueco';
import { ponTexto, T, Vivo, type Parte } from './Vivo';

const LADOS = { izq: 'A la izquierda', der: 'A la derecha', aba: 'Abajo', arr: 'Arriba' } as const;
const CENTRO = { x: '50%', y: '30%' };

export function Ministerios({ c, cambiar }: Parte) {
  const [cual, setCual] = useState(0);
  const [nuevo, setNuevo] = useState(false), [quitando, setQuitando] = useState(false);
  const m = c.ministerios[cual] ?? c.ministerios[0], total = c.ministerios.length, sig = c.ministerios[(cual + 1) % total], de = TEXTOS.ministeriosTexto;
  const elegir = (i: number) => { setCual(i); setNuevo(false); setQuitando(false); };
  const correr = (a: number) => { cambiar((x) => { const [uno] = x.ministerios.splice(cual, 1); x.ministerios.splice(a, 0, uno); }); elegir(a); };
  const editar = (f: (m: Ministerio) => void) => cambiar((x) => f(x.ministerios[cual]));
  const mover = (j: number, a: number) => editar((x) => {
    const [pieza] = x.medios.splice(j, 1);
    x.medios.splice(a, 0, pieza);
    if (j === 0 || a === 0) x.encuadre = { ...CENTRO };
  });
  // la portada siempre es una foto
  const puede = (j: number, a: number) => a >= 0 && a < m.medios.length && !(a === 0 && esVideo(m.medios[j])) && !(j === 0 && esVideo(m.medios[1]));
  return (
    <>
      <div className="escena yeso cabecera">
        <T c={c} cambiar={cambiar} k="ministeriosTitulo" como="titulo" />
        <Vivo como="lead" nombre={de.nombre} ayuda={de.ayuda} max={de.max} valor={conCantidad(textosDe(c).ministeriosTexto, total)} cambiar={(v) => cambiar((x) => ponTexto(x, 'ministeriosTexto', sinCantidad(v, total)))} />
      </div>
      <div className="pestanas" role="group" aria-label="Ministerio">
        {c.ministerios.map((x, i) => <button key={i} type="button" aria-pressed={!nuevo && i === cual} onClick={() => elegir(i)}><i style={estiloColor(x.color) as CSSProperties} aria-hidden="true" />{x.nombre || 'Sin nombre'}</button>)}
        {total < MAX_MINISTERIOS && <button type="button" className="mas" aria-pressed={nuevo} onClick={() => setNuevo(true)}>+ Agregar ministerio</button>}
      </div>
      {nuevo ? <Nuevo c={c} cancelar={() => setNuevo(false)} agregar={(n) => { cambiar((x) => { x.ministerios.push(n); }); elegir(total); }} /> : <>
      <div className="dos" key={cual}>
        <div>
          <div className="escena tinta" style={estiloColor(m.color) as CSSProperties}>
            <Vivo como="titulo" nombre="Nombre" max={20} valor={m.nombre} cambiar={(v) => editar((x) => { x.nombre = v; })} />
            <Vivo como="lead" nombre="Descripción" ayuda="Se ve al abrir el ministerio." max={160} valor={m.descripcion} cambiar={(v) => editar((x) => { x.descripcion = v; })} />
            <Vivo como="verso" nombre="Versículo" comillas max={120} valor={m.cita.texto} cambiar={(v) => editar((x) => { x.cita.texto = v; })} />
            <Vivo como="ref" nombre="Cita bíblica" max={40} valor={m.cita.ref} cambiar={(v) => editar((x) => { x.cita.ref = v; })} />
          </div>
          <ElegirColor valor={m.color} usados={c.ministerios.filter((x) => x !== m)} cambiar={(color) => editar((x) => { x.color = color; })} />
          <div className="campo"><label htmlFor="lado">Dónde va el texto al abrirlo</label>
            <select id="lado" value={m.lado} onChange={(e) => editar((x) => { x.lado = e.target.value as Ministerio['lado']; })}>
              {Object.entries(LADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <small>En el celular va arriba o abajo de las fotos.</small>
          </div>
        </div>
        <div className="encuadre">
          <div className="tarjeta" style={{ ...estiloColor(m.color), '--k': escalaNombre(m.nombre) } as CSSProperties}><img src={m.medios[0].src} alt="" style={{ objectPosition: `50% ${m.encuadre.y}`, transform: `translateX(-${m.encuadre.x})` }} /><span aria-hidden="true">{m.nombre}</span></div>
          <div className="encuadre-control">
            <h3>La tarjeta cerrada</h3>
            <p className="nota">Así se ve antes de abrirla. Mueve la foto hasta que se vea la cara.</p>
            {(['x', 'y'] as const).map((eje) => (
              <label className="rango" key={eje}>{eje === 'x' ? 'A los lados' : 'Arriba o abajo'}
                <input type="range" min={eje === 'x' ? 20 : 0} max={eje === 'x' ? 80 : 100} value={parseInt(m.encuadre[eje])} onChange={(e) => editar((x) => { x.encuadre[eje] = `${+e.target.value}%`; })} />
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="tarjetas">
        <div>
          <h3>La tarjeta abierta</h3>
          <div className="escena tinta abierta" style={estiloColor(m.color) as CSSProperties}>
            <b>{m.nombre}</b>
            <Vivo como="texto" nombre="Versión corta" ayuda="Si la dejas vacía sale la descripción." ejemplo={m.descripcion} max={110} valor={m.resumen ?? ''} cambiar={(v) => editar((x) => { if (v.trim()) x.resumen = v; else delete x.resumen; })} />
            <span className="ir"><T c={c} cambiar={cambiar} k="verFotos" como="enlace" corto /><i aria-hidden="true">→</i></span>
          </div>
        </div>
        <div>
          <h3>Al final de sus fotos</h3>
          <div className="escena tinta abierta" style={estiloColor(sig.color) as CSSProperties}>
            <T c={c} cambiar={cambiar} k="siguiente" como="rotulo" />
            <b>{sig.nombre}</b>
            <span className="ir"><T c={c} cambiar={cambiar} k="salir" como="enlace" corto /><i aria-hidden="true">✕</i></span>
          </div>
        </div>
      </div>
      <div className="sub">
        <h3>Fotos y videos</h3>
        <p className="nota">Hasta cinco. La primera es la portada y tiene que ser una foto.</p>
      </div>
      <div className="rejilla llena">
        {m.medios.map((medio, j) => (
          <div key={esVideo(medio) ? medio.video : medio.src}>
            <Hueco etiqueta={`${m.nombre}, ${j + 1}`} medio={medio} video={j > 0} cambiar={(n) => editar((x) => {
              if (j === 0) { const antes = x.medios[0].src; x.medios[0] = n as Foto; if ((n as Foto).src !== antes) x.encuadre = { ...CENTRO }; } else x.medios[j] = n;
            })} />
            <div className="acciones chicas">
              <button type="button" disabled={!puede(j, j - 1) || (j === 1 && esVideo(medio))} aria-label={`Mover antes la ${j + 1}`} onClick={() => mover(j, j - 1)}>Antes</button>
              <button type="button" disabled={!puede(j, j + 1)} aria-label={`Mover después la ${j + 1}`} onClick={() => mover(j, j + 1)}>Después</button>
              <button type="button" disabled={m.medios.length === 1 || (j === 0 && esVideo(m.medios[1]))} aria-label={`Quitar la ${j + 1}`} onClick={() => editar((x) => { x.medios.splice(j, 1); if (!j) x.encuadre = { ...CENTRO }; })}>Quitar</button>
            </div>
          </div>
        ))}
        {m.medios.length < 5 && <Hueco key={`nuevo-${m.medios.length}`} etiqueta={`una más a ${m.nombre}`} medio={null} video cambiar={(n) => editar((x) => { x.medios.push(n); })} />}
      </div>
      <div className="sub">
        <h3>Orden en la web</h3>
        <div className="acciones">
          <button type="button" className="boton" disabled={cual === 0} onClick={() => correr(cual - 1)}>Mover antes</button>
          <button type="button" className="boton" disabled={cual === total - 1} onClick={() => correr(cual + 1)}>Mover después</button>
          {total > MIN_MINISTERIOS && !quitando && <button type="button" className="texto peligro" onClick={() => setQuitando(true)}>Quitar este ministerio</button>}
        </div>
        {quitando && (
          <div className="aviso" role="alert">
            <p>¿Quitar <b>{m.nombre}</b>? Sale de la web cuando se publique. Desde Historial se puede recuperar.</p>
            <div className="acciones">
              <button type="button" className="boton" onClick={() => setQuitando(false)}>No, dejarlo</button>
              <button type="button" className="texto peligro" onClick={() => { cambiar((x) => { x.ministerios.splice(cual, 1); }); elegir(Math.max(0, cual - 1)); }}>Sí, quitarlo</button>
            </div>
          </div>
        )}
      </div>
      </>}
    </>
  );
}

/** Se llena aparte y entra al borrador cuando está completo: así nunca se guarda un ministerio a medias. */
function Nuevo({ c, agregar, cancelar }: { c: Contenido; agregar: (m: Ministerio) => void; cancelar: () => void }) {
  const [nombre, setNombre] = useState(''), [descripcion, setDescripcion] = useState(''), [verso, setVerso] = useState(''), [ref, setRef] = useState('');
  const [color, setColor] = useState<Color>(() => colorLibre(c.ministerios.map((m) => m.color)));
  const [foto, setFoto] = useState<Foto | null>(null);
  const repetido = c.ministerios.some((m) => m.nombre.trim().toLowerCase() === nombre.trim().toLowerCase());
  const falta = [!nombre.trim() && 'el nombre', !descripcion.trim() && 'la descripción', !verso.trim() && 'el versículo', !ref.trim() && 'la cita', !foto && 'la foto'].filter(Boolean);
  return (
    <div className="dos">
      <div>
        <div className="escena tinta" style={estiloColor(color) as CSSProperties}>
          <Vivo como="titulo" nombre="Nombre" max={20} ejemplo="Nombre" valor={nombre} cambiar={setNombre} />
          <Vivo como="lead" nombre="Descripción" ayuda="Qué hacen y a quién sirven, en una frase." ejemplo="Qué hacen y a quién sirven" max={110} valor={descripcion} cambiar={setDescripcion} />
          <Vivo como="verso" nombre="Versículo" comillas max={120} valor={verso} cambiar={setVerso} />
          <Vivo como="ref" nombre="Cita bíblica" max={40} valor={ref} cambiar={setRef} />
        </div>
        <ElegirColor valor={color} usados={c.ministerios} cambiar={setColor} />
        <p className="nota" role="status">{repetido ? 'Ya hay un ministerio con ese nombre.' : falta.length ? `Falta ${falta.join(', ')}.` : 'Después puedes agregar más fotos y elegir cómo se ve.'}</p>
        <div className="acciones">
          <button type="button" className="boton fuerte" disabled={!!falta.length || repetido} onClick={() => agregar({
            nombre: nombre.trim(), color, lado: (['izq', 'der', 'aba', 'arr'] as const)[c.ministerios.length % 4], descripcion: descripcion.trim(),
            cita: { texto: verso.trim(), ref: ref.trim() }, encuadre: { ...CENTRO }, medios: [foto!],
          })}>Agregar al borrador</button>
          <button type="button" className="boton" onClick={cancelar}>Cancelar</button>
        </div>
      </div>
      <div className="encuadre">
        <h3>Foto de portada</h3>
        <Hueco etiqueta="foto de portada" medio={foto} cambiar={(f) => { if (!esVideo(f)) setFoto(f); }} />
      </div>
    </div>
  );
}
