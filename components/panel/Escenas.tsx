'use client';

import type { CSSProperties } from 'react';
import { conHorario, DIAS } from '@/contenido/horario';
import { SITIO } from '@/contenido/iglesia';
import { escalaPara, MAX_SUBTITULO, MAX_TITULO, portadaDe, renglones } from '@/contenido/portada';
import { blancoDe, logoDe } from '@/contenido/logo';
import { nombreRed } from '@/contenido/redes';
import { nombreZona, renglonesDe, TEXTOS, textosDe, ZONAS, type Zona } from '@/contenido/textos';
import { esVideo, type TextoPortada } from '@/contenido/tipos';
import { Campo } from './Campo';
import { Hueco, HuecoFoto } from './Hueco';
import { LogosPie } from '../LogosPie';
import { Logo, Redes } from './LogoRedes';
import { Items, ponTexto, T, Vivo, type Parte } from './Vivo';

/* Cada parte de la web, con su fondo, su letra y su color. Se escribe encima. */

const flecha = <i aria-hidden="true">↗</i>;

export function Muro(p: Parte) {
  const { c, cambiar } = p, conVideo = c.muro.flat().filter(esVideo).length, t = portadaDe(c), primera = c.reuniones[0];
  const con = (f: (n: TextoPortada) => void) => cambiar((x) => { const n = { ...portadaDe(x) }; f(n); x.portada = n; });
  return (
    <>
      <div className="escena noche portada">
        <div className="fondo" aria-hidden="true">{c.muro.map((col, i) => <img key={i} src={esVideo(col[0]) ? col[0].poster : col[0].src} alt="" />)}</div>
        <div className="encima" style={{ '--k': renglones(t).escala } as CSSProperties}>
          <Vivo como="portada" nombre="Título" ayuda="Corto se ve más grande." max={MAX_TITULO} valor={t.titulo} cambiar={() => {}}
            resalta={{ texto: t.destaca, color: 'oro', cambiar: (parte, todo) => con((n) => { n.titulo = todo; if (parte) n.destaca = parte; else delete n.destaca; }) }} />
          <Vivo como="lead" nombre="Subtítulo" max={MAX_SUBTITULO} valor={t.subtitulo} cambiar={(v) => con((n) => { n.subtitulo = v; })} />
          <p className="proxima"><T {...p} k="proxima" como="ref" corto />: <span>{primera && `${primera.dia}, ${primera.hora}`}</span></p>
        </div>
      </div>
      <div className="escena noche"><Items nombre="Palabras que pasan debajo" como="cinta" max={24} tope={9} valor={renglonesDe(textosDe(c).marquesina)} cambiar={(l) => cambiar((x) => ponTexto(x, 'marquesina', l.join('\n')))} /></div>
      <div className="sub">
        <h3>Fotos</h3>
        <p className="nota">Toca una para cambiarla. En el celular se ven las dos primeras columnas, y cabe un video.</p>
      </div>
      <div className="muro">
        {c.muro.map((columna, i) => (
          <div key={i}>
            <h3>Columna {i + 1}</h3>
            {columna.map((m, j) => (
              <Hueco key={j} etiqueta={`columna ${i + 1}, foto ${j + 1}`} medio={m} sinAlt video={esVideo(m) || !conVideo} cambiar={(n) => cambiar((x) => { x.muro[i][j] = n; })} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

export function Invitaciones({ c, cambiar }: Parte) {
  return c.paneles.map((p, i) => (
    <section className="escena noche foto-y-texto" key={i} aria-label={`Panel ${i + 1}`}>
      <HuecoFoto etiqueta={p.titulo} foto={p.foto} cambiar={(f) => cambiar((x) => { x.paneles[i].foto = f; })} />
      <div>
        <Vivo como="titulo" nombre="Título" max={40} valor={p.titulo} cambiar={(v) => cambiar((x) => { x.paneles[i].titulo = v; })} />
        <Vivo como="lead" nombre="Texto" max={180} valor={p.texto} cambiar={(v) => cambiar((x) => { x.paneles[i].texto = v; })} />
        <Vivo como="ref" nombre="Cita bíblica" max={40} valor={p.ref} cambiar={(v) => cambiar((x) => { x.paneles[i].ref = v; })} />
      </div>
    </section>
  ));
}

export function Reuniones(p: Parte) {
  const { c, cambiar } = p, usados = c.reuniones.map((r) => r.diaSemana), libre = DIAS.findIndex((_, d) => !usados.includes(d));
  return (
    <>
      <div className="escena claro">
        <div className="cabecera">
          <T {...p} k="reunionesTitulo" como="titulo" />
          <div><T {...p} k="reunionesVerso" como="verso" comillas /><T {...p} k="reunionesRef" como="ref" /></div>
        </div>
        {c.reuniones.map((r, i) => (
          <section className="reunion" key={i} aria-label={r.dia}>
            <Hueco etiqueta={`foto del ${r.dia.toLowerCase()}`} sinAlt medio={{ src: r.foto, alt: '', ancho: 3, alto: 4 }} cambiar={(m) => { if (!esVideo(m)) cambiar((x) => { x.reuniones[i].foto = m.src; }); }} />
            <select className="dia" aria-label="Día" value={r.diaSemana} onChange={(e) => cambiar((x) => { x.reuniones[i] = conHorario({ ...x.reuniones[i], diaSemana: +e.target.value }); })}>
              {DIAS.map((d, n) => <option key={d} value={n} disabled={n !== r.diaSemana && usados.includes(n)}>{d}</option>)}
            </select>
            <div className="que">
              <Vivo como="lead" ia={null} nombre="Qué es" max={40} valor={r.nombre} cambiar={(v) => cambiar((x) => { x.reuniones[i].nombre = v; })} />
              <input type="time" aria-label="Hora" required value={`${String(Math.floor(r.minutos / 60)).padStart(2, '0')}:${String(r.minutos % 60).padStart(2, '0')}`}
                onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); if (Number.isInteger(h) && Number.isInteger(m)) cambiar((x) => { x.reuniones[i] = conHorario({ ...x.reuniones[i], minutos: h * 60 + m }); }); }} />
            </div>
            {c.reuniones.length > 1 && <button type="button" className="texto" aria-label={`Quitar la reunión del ${r.dia.toLowerCase()}`} onClick={() => cambiar((x) => { x.reuniones.splice(i, 1); })}>Quitar</button>}
          </section>
        ))}
        {libre >= 0 && <button type="button" className="boton" onClick={() => cambiar((x) => { x.reuniones.push(conHorario({ ...x.reuniones[0], diaSemana: libre, minutos: 1170, nombre: 'Culto' })); })}>Agregar reunión</button>}
      </div>
      <div className="escena azul lugar">
        <div><T {...p} k="donde" como="ref" /><T {...p} k="calle" como="direccion" /><T {...p} k="sector" como="direccion" /></div>
        <span className="pildora clara"><T {...p} k="llegar" como="enlace" corto />{flecha}</span>
      </div>
    </>
  );
}

export function Versiculo(p: Parte) {
  return (
    <>
      <div className="escena noche centro">
        <T {...p} k="versiculoTitulo" como="titulo" />
        <p className="hueco-biblia">Aquí se abre la Biblia en 3D, siempre en Mateo 28:18-20</p>
        <span className="pildora oscura"><T {...p} k="versiculoRef" como="ref" corto /></span>
      </div>
      <div className="sub">
        <h3>Si el teléfono no puede abrir la Biblia</h3>
        <p className="nota">En su lugar sale este versículo.</p>
      </div>
      <div className="escena noche centro"><T {...p} k="versiculoTexto" como="verso" comillas /></div>
    </>
  );
}

export function Pastores(p: Parte) {
  const { c, cambiar } = p;
  return (
    <div className="escena claro mitades">
      <div>
        <T {...p} k="familiaTitulo" como="titulo" />
        <T {...p} k="familiaTexto" como="lead" />
        <T {...p} k="familiaVerso" como="verso" comillas />
        <T {...p} k="familiaRef" como="ref" />
        <div className="firma"><T {...p} k="pastoresRotulo" como="rotulo" /><T {...p} k="pastores" como="nombre" /></div>
      </div>
      <div className="rejilla pareja">
        <HuecoFoto etiqueta="foto grande" foto={c.familia.grande} cambiar={(f) => cambiar((x) => { x.familia.grande = f; })} />
        <HuecoFoto etiqueta="foto pequeña" foto={c.familia.pequena} cambiar={(f) => cambiar((x) => { x.familia.pequena = f; })} />
      </div>
    </div>
  );
}

const PASOS = [['paso1Arriba', 'paso1', 'paso1Ir', 'Reuniones'], ['paso2Arriba', 'paso2', 'paso2Ir', 'la página de la fe'], ['paso3Arriba', 'paso3', 'paso3Ir', 'Ministerios'], ['paso4Arriba', 'paso4', 'paso4Ir', 'Instagram']] as const;

export function Pasos(p: Parte) {
  return (
    <div className="escena yeso">
      <div className="cabecera"><T {...p} k="pasosTitulo" como="titulo" /><T {...p} k="pasosTexto" como="lead" /></div>
      <div className="pasos">
        {PASOS.map(([arriba, titulo, ir, donde]) => (
          <div className="paso" key={titulo} role="group" aria-label={`Lleva a ${donde}`}>
            <small>Lleva a {donde}</small>
            <T {...p} k={arriba} como="rotulo" /><T {...p} k={titulo} como="subtitulo" />
            <span className="ir"><T {...p} k={ir} como="enlace" corto />{flecha}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Fe(p: Parte) {
  const { c, cambiar } = p, t = textosDe(c);
  return (
    <>
      <div className="escena noche mitades">
        <div style={{ '--k': escalaPara(t.feTitulo, TEXTOS.feTitulo.de) } as CSSProperties}>
          <T {...p} k="feTitulo" como="portada" />
          <T {...p} k="feTexto" como="lead" />
          <div className="firma"><T {...p} k="feRotulo" como="rotulo" /><b>{t.pastores}</b><small>Los nombres se cambian en {nombreZona(c, 'familia')}.</small></div>
        </div>
        <HuecoFoto etiqueta="foto de Nuestra fe" foto={c.fe.foto} cambiar={(f) => cambiar((x) => { x.fe.foto = f; })} />
      </div>
      <div className="escena claro">
        <T {...p} k="rumboTitulo" como="titulo" />
        <div className="rumbo">
          <div className="azul"><T {...p} k="mision" como="titulo" /><T {...p} k="misionTexto" como="texto" /><T {...p} k="misionRef" como="ref" /></div>
          <div className="papel"><T {...p} k="vision" como="titulo" /><T {...p} k="visionTexto" como="texto" /></div>
        </div>
      </div>
      <div className="escena noche lado"><T {...p} k="valoresTitulo" como="titulo" /><Items nombre={t.valoresTitulo} como="enlace" max={120} tope={40} valor={c.fe.valores} cambiar={(l) => cambiar((x) => { x.fe.valores = l; })} /></div>
      <div className="escena claro lado"><T {...p} k="credoTitulo" como="titulo" /><Items nombre={t.credoTitulo} como="texto" max={120} tope={40} valor={c.fe.credo} cambiar={(l) => cambiar((x) => { x.fe.credo = l; })} /></div>
      <div className="escena noche lado"><T {...p} k="principiosTitulo" como="titulo" /><Items nombre={t.principiosTitulo} como="enlace" max={120} tope={40} valor={c.fe.principios} cambiar={(l) => cambiar((x) => { x.fe.principios = l; })} /></div>
    </>
  );
}

export function MenuPie(p: Parte) {
  const { c, cambiar } = p, t = textosDe(c), logo = logoDe(c), blanco = blancoDe(logo) ?? logo;
  return (
    <>
      <div className="escena noche menu-web" role="group" aria-label="Menú">
        <img src={blanco.src} width={blanco.ancho} height={blanco.alto} alt="" className={blanco === logo ? 'tenido' : undefined} />
        <T {...p} k="menuReuniones" como="enlace" corto /><T {...p} k="menuNosotros" como="enlace" corto /><T {...p} k="menuActividades" como="enlace" corto /><T {...p} k="menuMinisterios" como="enlace" corto /><T {...p} k="menuFe" como="enlace" corto />
        <span className="pildora fuerte"><T {...p} k="menuVisita" como="enlace" corto />{flecha}</span>
      </div>
      <div className="escena noche pie" role="group" aria-label="Pie de página">
        <div style={{ '--k': escalaPara(t.pieGrande, TEXTOS.pieGrande.de) } as CSSProperties}>
          <T {...p} k="pieGrande" como="gigante" resalta={{ texto: t.pieDorado || undefined, color: 'oro', cambiar: (parte, todo) => cambiar((x) => { ponTexto(x, 'pieGrande', todo); ponTexto(x, 'pieDorado', parte ?? ''); }) }} />
        </div>
        <T {...p} k="pieVerso" como="lead" comillas /><T {...p} k="pieRef" como="ref" />
        <div className="pie-tres">
          <div><T {...p} k="pieDonde" como="rotulo" /><p>{t.calle}<br />{t.sector}</p><small>Se cambia en {nombreZona(c, 'reuniones')}.</small></div>
          <div><T {...p} k="pieCuando" como="rotulo" />{c.reuniones.map((r) => <p key={r.dia}>{r.dia} {r.nombre}, {r.hora}</p>)}</div>
          <div><T {...p} k="escribenos" como="rotulo" /><T {...p} k="piePregunta" como="texto" /><div className="pie-redes"><span className="ir"><T {...p} k="pieInstagram" como="enlace" corto />{flecha}</span>{c.redes?.map((u) => <span className="ir" key={u}>{nombreRed(u)}{flecha}</span>)}</div></div>
        </div>
        <div className="papel derechos"><LogosPie logo={logo} /><T {...p} k="pieDerechos" como="ref" /></div>
      </div>
      <Logo {...p} />
      <Redes {...p} />
    </>
  );
}

export function Google(p: Parte) {
  const t = textosDe(p.c), titulo = portadaDe(p.c).titulo;
  return (
    <>
      <h3>Al buscar en Google</h3>
      <div className="escena blanco buscador">
        <small>{new URL(SITIO).host}</small>
        <T {...p} k="googleTitulo" como="g-titulo" />
        <p>{titulo}</p>
        <T {...p} k="googleTexto" como="g-texto" />
        <p>Reuniones: los horarios. {t.calle}.</p>
      </div>
      <div className="escena blanco buscador">
        <small>{new URL(SITIO).host} › fe</small>
        <T {...p} k="googleFeTitulo" como="g-titulo" />
        <T {...p} k="googleFeTexto" como="g-texto" />
      </div>
      <h3>Al compartir el enlace</h3>
      <div className="escena blanco compartir">
        <img src="/img/compartir.jpg" width={1200} height={630} alt="" />
        <div><b>Oasis de Bendición II · {titulo}</b><T {...p} k="googleCompartir" como="g-texto" /></div>
      </div>
    </>
  );
}

/** El nombre de esta parte dentro del panel. Solo lo ve el equipo, por eso no hace falta publicarlo. */
export function NombreZona({ c, cambiar, zona }: Parte & { zona: Zona }) {
  return (
    <section className="grupo nombre-zona">
      <Campo texto="Nombre de esta parte en el panel" ayuda="Solo lo ve el equipo. Se guarda sin publicar." max={24} valor={c.nombres?.[zona] ?? ZONAS[zona]}
        cambiar={(v) => cambiar((x) => {
          const n = { ...x.nombres };
          if (v === ZONAS[zona]) delete n[zona]; else n[zona] = v;
          if (Object.keys(n).length) x.nombres = n; else delete x.nombres;
        })} />
    </section>
  );
}
