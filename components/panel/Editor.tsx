'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { guardar, publicar } from '@/app/(panel)/panel/acciones';
import { conHorario, DIAS } from '@/contenido/horario';
import { esVideo, type Contenido, type Foto, type Ministerio } from '@/contenido/tipos';
import type { Version } from '@/servidor/borrador';
import { Hueco, HuecoFoto } from './Hueco';
import { Cabeza } from './Cabeza';
import { Icono } from './Iconos';

type Zona = 'muro' | 'frase' | 'paneles' | 'reuniones' | 'ministerios' | 'familia' | 'fe';
const ZONAS: Record<Zona, string> = { muro: 'Portada', frase: 'Frase', paneles: 'Invitaciones', reuniones: 'Reuniones', ministerios: 'Ministerios', familia: 'Familia', fe: 'Nuestra fe' };
const zonas = Object.keys(ZONAS) as Zona[];
/** Dónde se ve cada parte, para que nadie tenga que adivinar qué está cambiando. */
const DONDE: Record<Zona, string> = {
  muro: 'Las fotos que se mueven detrás de «Nadie está demasiado lejos».',
  frase: 'Un versículo o una frase corta debajo de la portada, con el título «Una palabra para ti».',
  paneles: 'Los tres paneles: Llega como estás, No camines solo y Lleva esperanza.',
  reuniones: 'Los días y las horas de los cultos.',
  ministerios: 'Las tarjetas de «Dios puede usarte» y lo que se ve al abrirlas.',
  familia: 'Las dos fotos de «Aquí tienes familia».',
  fe: 'La foto que abre la página Nuestra fe. Los textos de la fe no se cambian desde aquí.',
};
/** Compara sin importar el orden de los campos: la base de datos los reordena. */
const huella = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

type Props = { inicial: Contenido; revision: number; publicado: Contenido; ultima: Version | null; admin: boolean };
type Estado = 'guardado' | 'pendiente' | 'guardando' | 'error';
type Cambia = (f: (c: Contenido) => void) => void;

export function Editor({ inicial, revision, publicado, ultima, admin }: Props) {
  const [c, setC] = useState(inicial);
  const [zona, setZona] = useState<Zona>('muro');
  const [estado, setEstado] = useState<Estado>('guardado');
  const [error, setError] = useState('');
  const [enWeb, setEnWeb] = useState(publicado);
  const [aviso, setAviso] = useState('');
  const [publicando, setPublicando] = useState(false);
  const actual = useRef(inicial), rev = useRef(revision), sucio = useRef(false), cerrado = useRef(false);
  const cola = useRef<Promise<boolean>>(Promise.resolve(true)), reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const confirmar = useRef<HTMLDialogElement>(null), vista = useRef<HTMLFormElement>(null);

  /** Guarda lo pendiente, de uno en uno. Devuelve si todo quedó guardado. */
  const guardarYa = useCallback(() => {
    clearTimeout(reloj.current);
    cola.current = cola.current.then(async () => {
      if (!sucio.current) return true;
      if (cerrado.current) return false;
      sucio.current = false;
      setEstado('guardando');
      try {
        const r = await guardar(actual.current, rev.current);
        if (r.ok) { rev.current = r.revision; setError(''); setEstado(sucio.current ? 'pendiente' : 'guardado'); return true; }
        if (r.conflicto) cerrado.current = true;
        setError(r.error);
      } catch { setError('No hay conexión. Tus cambios siguen aquí; no cierres esta página.'); }
      sucio.current = true;
      setEstado('error');
      return false;
    });
    return cola.current;
  }, []);

  const cambiar: Cambia = useCallback((f) => {
    const copia = structuredClone(actual.current);
    f(copia);
    actual.current = copia;
    sucio.current = true;
    setC(copia); setAviso(''); setEstado('pendiente');
    clearTimeout(reloj.current);
    reloj.current = setTimeout(guardarYa, 900);
  }, [guardarYa]);

  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => { if (sucio.current) { guardarYa(); e.preventDefault(); } };
    addEventListener('beforeunload', alSalir);
    // al pasar a otra página del panel no hay aviso: se guarda
    return () => { removeEventListener('beforeunload', alSalir); if (sucio.current) guardarYa(); };
  }, [guardarYa]);

  const cambiadas = zonas.filter((z) => huella(c[z]) !== huella(enWeb[z]));
  const textoEstado = { guardado: cambiadas.length ? 'Borrador guardado' : 'Igual que la web', pendiente: 'Guardando…', guardando: 'Guardando…', error: 'Sin guardar' }[estado];

  async function alPublicar() {
    setPublicando(true);
    if (await guardarYa()) {
      const enviado = actual.current;
      try {
        const r = await publicar(rev.current);
        if (r.ok) { setEnWeb(enviado); setAviso('Publicado. Ya está en la web.'); } else { setError(r.error); }
      } catch { setError('No hay conexión. Revisa la web antes de intentarlo otra vez.'); }
    }
    setPublicando(false);
    confirmar.current?.close();
  }

  const tono = error || estado === 'error' ? 'mal' : aviso ? 'bien' : estado === 'guardado' ? (cambiadas.length ? 'listo' : 'igual') : 'activo';
  const fecha = ultima && new Intl.DateTimeFormat('es-DO', { dateStyle: 'long', timeZone: 'America/Santo_Domingo' }).format(new Date(ultima.publicado));

  return (
    <>
      <Cabeza titulo="Contenido" meta={fecha ? <>Última publicación: {fecha}, {ultima!.automatica ? 'automática, con la reserva' : `por ${ultima!.autor}`}</> : 'Todavía no se ha publicado desde el panel'} />
      <div className="editor">
        <div className="indice" role="tablist" aria-label="Partes de la web" aria-orientation="vertical">
          {zonas.map((z, i) => (
            <button key={z} type="button" role="tab" id={`z-${z}`} aria-selected={zona === z} aria-controls="zona" onClick={() => setZona(z)}>
              <span className="num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="nombre">{ZONAS[z]}</span>
              {cambiadas.includes(z) && <span className="cambio"><span className="oculto">, con cambios sin publicar</span></span>}
            </button>
          ))}
        </div>
        <section id="zona" className="zona" role="tabpanel" aria-labelledby={`z-${zona}`} key={zona}>
          <header className="zona-cabeza">
            <h2>{ZONAS[zona]}</h2>
            <p>{DONDE[zona]}</p>
          </header>
          {zona === 'muro' && <Muro c={c} cambiar={cambiar} />}
          {zona === 'frase' && <FraseWeb c={c} cambiar={cambiar} />}
          {zona === 'paneles' && <Invitaciones c={c} cambiar={cambiar} />}
          {zona === 'reuniones' && <Reuniones c={c} cambiar={cambiar} />}
          {zona === 'ministerios' && <Ministerios c={c} cambiar={cambiar} />}
          {zona === 'familia' && (
            <div className="rejilla">
              <HuecoFoto etiqueta="foto grande" foto={c.familia.grande} cambiar={(f) => cambiar((x) => { x.familia.grande = f; })} />
              <HuecoFoto etiqueta="foto pequeña" foto={c.familia.pequena} cambiar={(f) => cambiar((x) => { x.familia.pequena = f; })} />
            </div>
          )}
          {zona === 'fe' && <div className="rejilla"><HuecoFoto etiqueta="foto de Nuestra fe" foto={c.fe.foto} cambiar={(f) => cambiar((x) => { x.fe.foto = f; })} /></div>}
        </section>
      </div>

      <div className={`cierre ${tono}`}>
        <div className="cierre-in">
          <p className="estado" role="status"><i aria-hidden="true" /><span>{error || aviso || textoEstado}</span>
            {cerrado.current && <button type="button" onClick={() => { sucio.current = false; location.reload(); }}>Cargar lo último</button>}
            {estado === 'error' && !cerrado.current && <button type="button" onClick={() => guardarYa()}>Reintentar</button>}
          </p>
          <form ref={vista} method="post" action="/panel/vista">
            <button type="button" className="boton claro" aria-label="Ver cómo queda en la web" onClick={async () => { if (await guardarYa()) vista.current?.submit(); }}><Icono nombre="ojo" /><span className="largo">Ver cómo queda</span><span className="corto">Ver</span></button>
          </form>
          {admin && <button type="button" className="boton fuerte" disabled={!cambiadas.length || estado === 'error'} onClick={() => confirmar.current?.showModal()}>Publicar</button>}
        </div>
      </div>
      <dialog ref={confirmar} className="dialogo" aria-labelledby="pub-t">
        <h2 id="pub-t">¿Publicar en la web?</h2>
        <p>Cambia: <b>{cambiadas.map((z) => ZONAS[z]).join(', ')}</b>. Todos lo verán enseguida, y puedes volver atrás desde Historial.</p>
        <div className="acciones">
          <button type="button" className="boton" disabled={publicando} onClick={() => confirmar.current?.close()}>Todavía no</button>
          <button type="button" className="boton fuerte" disabled={publicando} onClick={alPublicar}>{publicando ? 'Publicando…' : 'Sí, publicar'}</button>
        </div>
      </dialog>
    </>
  );
}

type Parte = { c: Contenido; cambiar: Cambia };

function Campo({ texto, valor, max, largo, ayuda, cambiar }: { texto: string; valor: string; max: number; largo?: boolean; ayuda?: string; cambiar: (v: string) => void }) {
  const id = useId(), props = { id, value: valor, maxLength: max, onChange: (e: { target: { value: string } }) => cambiar(e.target.value) };
  return (
    <div className="campo"><label htmlFor={id}>{texto}</label>
      {largo ? <textarea rows={3} {...props} /> : <input {...props} />}
      {(ayuda || valor.length > max * 0.8) && <small>{ayuda} {valor.length > max * 0.8 && `Quedan ${max - valor.length} letras.`}</small>}
    </div>
  );
}

function Muro({ c, cambiar }: Parte) {
  const conVideo = c.muro.flat().filter(esVideo).length;
  return (
    <>
      <p className="nota">En el celular solo se ven las dos primeras columnas. Cabe un video.</p>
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

function FraseWeb({ c, cambiar }: Parte) {
  const f = c.frase;
  if (!f) return (
    <div className="sub-vacio">
      <p className="nota">Ahora ese espacio no aparece en la web.</p>
      <button type="button" className="boton" onClick={() => cambiar((x) => { x.frase = { texto: 'Jehová es mi pastor; nada me faltará.', ref: 'Salmo 23:1' }; })}>Agregar una frase</button>
    </div>
  );
  return (
    <div className="frase-campos">
      <Campo texto="Frase o versículo" valor={f.texto} max={180} largo cambiar={(v) => cambiar((x) => { x.frase = { ...f, texto: v }; })} />
      <Campo texto="Cita bíblica" ayuda="Opcional, si no es un versículo." valor={f.ref ?? ''} max={40} cambiar={(v) => cambiar((x) => { x.frase = v ? { texto: f.texto, ref: v } : { texto: f.texto }; })} />
      <button type="button" className="texto peligro" onClick={() => cambiar((x) => { delete x.frase; })}>Quitar de la web</button>
    </div>
  );
}

function Invitaciones({ c, cambiar }: Parte) {
  return c.paneles.map((p, i) => (
    <section className="bloque con-foto" key={i}>
      <HuecoFoto etiqueta={p.titulo} foto={p.foto} cambiar={(f) => cambiar((x) => { x.paneles[i].foto = f; })} />
      <div>
        <Campo texto="Título" valor={p.titulo} max={40} cambiar={(v) => cambiar((x) => { x.paneles[i].titulo = v; })} />
        <Campo texto="Texto" valor={p.texto} max={180} largo cambiar={(v) => cambiar((x) => { x.paneles[i].texto = v; })} />
        <Campo texto="Cita bíblica" valor={p.ref} max={40} cambiar={(v) => cambiar((x) => { x.paneles[i].ref = v; })} />
      </div>
    </section>
  ));
}

function Reuniones({ c, cambiar }: Parte) {
  const usados = c.reuniones.map((r) => r.diaSemana), libre = DIAS.findIndex((_, d) => !usados.includes(d));
  return (
    <>
      <p className="nota">Cambia a la vez en la portada, en Reuniones, en el pie de página y en lo que lee Google.</p>
      {c.reuniones.map((r, i) => (
        <section className="bloque con-foto" key={i}>
          <Hueco etiqueta={`foto del ${r.dia.toLowerCase()}`} sinAlt medio={{ src: r.foto, alt: '', ancho: 3, alto: 4 }} cambiar={(m) => { if (!esVideo(m)) cambiar((x) => { x.reuniones[i].foto = m.src; }); }} />
          <div>
            <div className="fila">
              <div className="campo"><label htmlFor={`dia-${i}`}>Día</label>
                <select id={`dia-${i}`} value={r.diaSemana} onChange={(e) => cambiar((x) => { x.reuniones[i] = conHorario({ ...x.reuniones[i], diaSemana: +e.target.value }); })}>
                  {DIAS.map((d, n) => <option key={d} value={n} disabled={n !== r.diaSemana && usados.includes(n)}>{d}</option>)}
                </select>
              </div>
              <div className="campo"><label htmlFor={`hora-${i}`}>Hora</label>
                <input id={`hora-${i}`} type="time" required value={`${String(Math.floor(r.minutos / 60)).padStart(2, '0')}:${String(r.minutos % 60).padStart(2, '0')}`}
                  onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); if (Number.isInteger(h) && Number.isInteger(m)) cambiar((x) => { x.reuniones[i] = conHorario({ ...x.reuniones[i], minutos: h * 60 + m }); }); }} />
              </div>
            </div>
            <Campo texto="Qué es" valor={r.nombre} max={40} cambiar={(v) => cambiar((x) => { x.reuniones[i].nombre = v; })} />
            {c.reuniones.length > 1 && <button type="button" className="boton quitar" onClick={() => cambiar((x) => { x.reuniones.splice(i, 1); })}>Quitar esta reunión</button>}
          </div>
        </section>
      ))}
      {libre >= 0 && <button type="button" className="boton" onClick={() => cambiar((x) => { x.reuniones.push(conHorario({ ...x.reuniones[0], diaSemana: libre, minutos: 1170, nombre: 'Culto' })); })}>Agregar reunión</button>}
    </>
  );
}

function Ministerios({ c, cambiar }: Parte) {
  const [cual, setCual] = useState(0);
  const m = c.ministerios[cual];
  const editar = (f: (m: Ministerio) => void) => cambiar((x) => f(x.ministerios[cual]));
  const mover = (j: number, a: number) => editar((x) => {
    const [pieza] = x.medios.splice(j, 1);
    x.medios.splice(a, 0, pieza);
    if (j === 0 || a === 0) x.encuadre = { x: '50%', y: '30%' };
  });
  // la portada siempre es una foto
  const puede = (j: number, a: number) => a >= 0 && a < m.medios.length && !(a === 0 && esVideo(m.medios[j])) && !(j === 0 && esVideo(m.medios[1]));
  return (
    <>
      <div className="pestanas" role="group" aria-label="Ministerio">
        {c.ministerios.map((x, i) => <button key={x.color} type="button" aria-pressed={i === cual} onClick={() => setCual(i)}>{x.nombre}</button>)}
      </div>
      <div className="dos" key={cual}>
        <div>
          <Campo texto="Descripción" valor={m.descripcion} max={160} largo cambiar={(v) => editar((x) => { x.descripcion = v; })} />
          <Campo texto="Versión corta, para la tarjeta" ayuda="Opcional. Si la dejas vacía se usa la descripción." valor={m.resumen ?? ''} max={110} largo cambiar={(v) => editar((x) => { if (v.trim()) x.resumen = v; else delete x.resumen; })} />
          <Campo texto="Versículo" valor={m.cita.texto} max={120} largo cambiar={(v) => editar((x) => { x.cita.texto = v; })} />
          <Campo texto="Cita bíblica" valor={m.cita.ref} max={40} cambiar={(v) => editar((x) => { x.cita.ref = v; })} />
        </div>
        <div className="encuadre">
          <h3>La tarjeta cerrada</h3>
          <div className="tarjeta"><img src={m.medios[0].src} alt="" style={{ objectPosition: `50% ${m.encuadre.y}`, transform: `translateX(-${m.encuadre.x})` }} /></div>
          {(['x', 'y'] as const).map((eje) => (
            <label className="rango" key={eje}>{eje === 'x' ? 'A los lados' : 'Arriba o abajo'}
              <input type="range" min={eje === 'x' ? 20 : 0} max={eje === 'x' ? 80 : 100} value={parseInt(m.encuadre[eje])} onChange={(e) => editar((x) => { x.encuadre[eje] = `${+e.target.value}%`; })} />
            </label>
          ))}
        </div>
      </div>
      <div className="sub">
        <h3>Fotos y videos</h3>
        <p className="nota">Hasta cinco. La primera es la portada de la tarjeta y tiene que ser una foto.</p>
      </div>
      <div className="rejilla">
        {m.medios.map((medio, j) => (
          <div key={esVideo(medio) ? medio.video : medio.src}>
            <Hueco etiqueta={`${m.nombre}, ${j + 1}`} medio={medio} video={j > 0} cambiar={(n) => editar((x) => {
              if (j === 0) { const antes = x.medios[0].src; x.medios[0] = n as Foto; if ((n as Foto).src !== antes) x.encuadre = { x: '50%', y: '30%' }; } else x.medios[j] = n;
            })} />
            <div className="acciones chicas">
              <button type="button" disabled={!puede(j, j - 1) || (j === 1 && esVideo(medio))} aria-label={`Mover antes la ${j + 1}`} onClick={() => mover(j, j - 1)}>Antes</button>
              <button type="button" disabled={!puede(j, j + 1)} aria-label={`Mover después la ${j + 1}`} onClick={() => mover(j, j + 1)}>Después</button>
              <button type="button" disabled={m.medios.length === 1 || (j === 0 && esVideo(m.medios[1]))} aria-label={`Quitar la ${j + 1}`} onClick={() => editar((x) => { x.medios.splice(j, 1); if (!j) x.encuadre = { x: '50%', y: '30%' }; })}>Quitar</button>
            </div>
          </div>
        ))}
        {m.medios.length < 5 && <Hueco key={`nuevo-${m.medios.length}`} etiqueta={`una más a ${m.nombre}`} medio={null} video cambiar={(n) => editar((x) => { x.medios.push(n); })} />}
      </div>
    </>
  );
}
