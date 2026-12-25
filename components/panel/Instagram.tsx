'use client';

import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import { agregarPieza, dejarFacebook, enviarInstagram, guardarInstagram, programarInstagram, quitarInstagram, repetirFacebook, seguirFacebook, seguirInstagram, type Fallo } from '@/app/(panel)/panel/acciones';
import type { Diseno, FotoWeb, Traido } from '@/contenido/diseno';
import { BUENAS_ETIQUETAS, esHistoria, esTemporal, etiquetasEn, esVideoIG, formatoDe, MAX_ALT, MAX_FOTOS, MAX_TEXTO, portadaDe, problema, RAZON_VIDEO, SEGUNDOS_VIDEO, type Formato, type MedioIG } from '@/contenido/instagram';
import type { Logos } from '@/contenido/logo';
import { conFuentes, fotosDe, leidoDe, SOLA, textosDe, tituloDe, type Guardada, type Hoja } from '@/contenido/plantillas';
import { hoy, sumarDias } from '@/contenido/actividades';
import { aInstante, deInstante, diceHora, MAX_DIAS_PROGRAMADA, problemaHora } from '@/contenido/programar';
import type { leerInstagram, Publicacion } from '@/servidor/instagram';
import { porCompletar } from '@/contenido/retoques';
import { Ayuda, tarjetaDe } from './Ayuda';
import { ConIA, Retoque, SIN_GUARDAR } from './Retoque';
import { Cabeza } from './Cabeza';
import type { Resultado } from './EditorDiseno';
import { Ideas, type Idea } from './Ideas';
import { cargarFoto } from './foto';
import { ElegirMusica } from './Musica';
import { RecortadorVideo } from './RecortadorVideo';
import { abrirAudio, abrirVideo, esLocal, prepararConMusica, prepararReel, soltarLocales, subirParaWeb, subirTemporales, urlLocal, type AudioAbierto, type VideoAbierto } from './subir';
import type { Fragmento } from './unir';
import type { Tramo } from './video';
import { Suave } from './Suave';

const Editor = dynamic(() => import('./EditorDiseno'), { ssr: false });

/** Lo que el editor puede traer de la web. guardadas: las plantillas del equipo; null si falta crear su tabla. */
export type Web = { traidos: Traido[]; fotos: FotoWeb[]; ideas: Idea[]; guardadas: Guardada[] | null; logos: Logos; hoy: NonNullable<Diseno['fecha']> };
const FORMATOS: [Formato, string][] = [['publicacion', 'Publicación'], ['historia', 'Historia'], ['reel', 'Reel']];
const NADA: Record<Formato, MedioIG[]> = { publicacion: [], historia: [], reel: [] };
const AGREGAR: Record<Formato, [string, string]> = {
  publicacion: ['Agregar fotos', 'Hasta 10, con diseño o tal como están'], historia: ['Agregar foto o video', 'Con diseño o tal como está'], reel: ['Agregar video', `Hasta ${SEGUNDOS_VIDEO} segundos, con su sonido`],
};
type Props = NonNullable<Awaited<ReturnType<typeof leerInstagram>>> & { admin: boolean; /** Hay un servicio de IA configurado. */ conIA: boolean; web: Web };

const dia = (iso: string) => new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'short', timeZone: 'America/Santo_Domingo' }).format(new Date(iso));
/** Una historia con música es un video, pero se hizo con una foto. */
const fotoDe = (m?: MedioIG) => (m && esVideoIG(m) ? m.base : m);
/** Las fotos que subió el equipo, sin el diseño encima. No cuentan las que ya están en la web. */
const propiasDe = (m?: MedioIG) => { const d = fotoDe(m)?.diseno; return d ? fotosDe(d).filter((c) => esLocal(c.src) || esTemporal(c.src)) : []; };
const resumen = (p: Publicacion) => {
  const [uno] = p.medios, m = (esVideoIG(uno) && uno.base) || uno, titulo = 'diseno' in m && m.diseno && tituloDe(m.diseno);
  return (esHistoria(p.medios) ? '' : p.texto.split('\n')[0].slice(0, 90)) || titulo || ('video' in m ? 'Video sin texto' : 'Foto sin texto');
};
/** Instagram quita las historias a las 24 horas: después el enlace no lleva a nada. */
const sigueAhi = (p: Publicacion) => !esHistoria(p.medios) || Date.now() - Date.parse(p.publicado!) < 86400000;

export function Instagram({ cuenta, abiertas, publicadas, conReloj, admin, conIA, web }: Props) {
  // cada formato guarda lo suyo: cambiar de uno a otro no borra nada
  const [formato, setFormato] = useState<Formato>('publicacion'), [todos, setTodos] = useState(NADA), [texto, setTexto] = useState('');
  // las fotos que además se guardan para la web. Lo demás se borra cuando sale en Instagram
  const [paraWeb, setParaWeb] = useState<string[]>([]), [avance, setAvance] = useState<number | null>(null);
  const medios = todos[formato], historia = formato === 'historia';
  const setMedios = (f: (m: MedioIG[]) => MedioIG[]) => setTodos((v) => ({ ...v, [formato]: f(v[formato]) }));
  // la pendiente que se está cambiando, o null si es nueva
  const [editando, setEditando] = useState<number | null>(null);
  // el diseño listo que se tocó: la tarjeta lo abre en el editor
  const [pedido, setPedido] = useState<Hoja | null>(null);
  // cambia al vaciar la tarjeta: así «Deshacer» no trae el texto de una publicación que ya salió
  const [ronda, setRonda] = useState(0);
  const publicacion = () => ({ texto: historia ? '' : texto, medios });
  const [error, setError] = useState(''), [aviso, setAviso] = useState('');
  // "nueva" es la de la tarjeta; si no, una de la lista a la que se le cambia la hora
  const [confirmar, setConfirmar] = useState(false), [horario, setHorario] = useState<Publicacion | 'nueva' | null>(null), [subiendo, setSubiendo] = useState(false);
  const [ocupado, empezar] = useTransition(), [cual, setCual] = useState('');
  const esperando = (id: string) => ocupado && cual === id;
  const tarjeta = useRef<HTMLDivElement>(null);

  const faltanEnFacebook = publicadas.filter((p) => p.facebook && p.facebook.estado !== 'publicada');
  const vacia = !medios.length && (historia || !texto.trim()), falta = problema(texto, medios);
  const abierta = abiertas.find((p) => p.id === editando);
  const limpiar = () => { if (!historia) { setTexto(''); setRonda((r) => r + 1); } setTodos((v) => ({ ...v, [formato]: [], ...(abierta && { [formatoDe(abierta.medios)]: [] }) })); setEditando(null); };
  const hacer = (id: string, tarea: () => Promise<string | Fallo>) => {
    setCual(id); setError(''); setAviso('');
    empezar(async () => {
      try {
        const r = await tarea();
        if (typeof r === 'string') setAviso(r); else setError(r.error);
      } catch { setError('No hay conexión. Vuelve a cargar la página para ver cómo quedó.'); }
    });
  };
  /** Sube lo que falta y la guarda. Si algo falla, la tarjeta sigue como estaba. */
  const dejarGuardada = async () => {
    const p = publicacion();
    let subidos: MedioIG[];
    try { subidos = await subirTemporales(p.medios, setAvance); } catch (e) { return { ok: false as const, error: `${e instanceof Error ? e.message : 'No se pudo subir.'} Lo que armaste sigue aquí.` }; } finally { setAvance(null); }
    const r = await guardarInstagram(editando, { ...p, medios: subidos });
    if (!r.ok) return r;
    limpiar();
    return { ...r, nota: await aReserva(p.medios) };
  };
  /** Antes de publicar: después, la foto temporal ya no está. Si falla no detiene la publicación. */
  const aReserva = async (lista: MedioIG[]) => {
    const van = new Map(lista.flatMap((m) => propiasDe(m).filter((c) => paraWeb.includes(c.src)).map((c) => [c.src, { c, m: fotoDe(m)! }] as const)));
    let bien = 0;
    for (const [f, { c, m }] of van) {
      // si el diseño tiene textos, la descripción es de ellos y no de la foto
      try { if ((await agregarPieza({ tipo: 'foto', datos: await subirParaWeb(f, c.fx, c.fy, textosDe(m.diseno!).length ? '' : m.alt) })).ok) bien++; } catch { /* se avisa abajo */ }
    }
    setParaWeb((v) => v.filter((f) => !van.has(f)));
    if (!van.size) return '';
    return bien === van.size ? ` ${bien > 1 ? 'Las fotos quedaron' : 'La foto quedó'} en Reserva.` : ' No se pudo guardar todo en Reserva: agrega la foto desde ahí.';
  };
  const guardar = () => hacer('guardar', async () => {
    const r = await dejarGuardada();
    return r.ok ? (admin ? 'Quedó en Por publicar.' : 'Lista. Un administrador la revisa y la publica.') + r.nota : r;
  });
  const publicar = (facebook?: boolean) => {
    setConfirmar(false);
    hacer('publicar', async () => {
      const r = await dejarGuardada();
      if (!r.ok) return r;
      // ya está guardada: si Instagram falla, queda en Por publicar con el motivo
      const e = await enviarInstagram(r.id, r.revision, facebook);
      return e.ok ? (facebook ? 'Va en camino a Instagram y después a Facebook.' : 'Va en camino a Instagram.') + r.nota : e;
    });
  };
  const programar = (cuando: Cuando | null, facebook?: boolean) => {
    const cual = horario!;
    setHorario(null);
    hacer(cual === 'nueva' ? 'programar' : `hora${cual.id}`, async () => {
      const r = cual === 'nueva' ? await dejarGuardada() : { ok: true as const, id: cual.id, revision: cual.revision, nota: '' };
      if (!r.ok) return r;
      const e = await programarInstagram(r.id, r.revision, cuando, facebook);
      return e.ok ? (cuando ? `Sale sola ${enTexto(aInstante(cuando.fecha, cuando.hora).toISOString())}` : 'Ya no tiene hora. Quedó en Por publicar.') + r.nota : e;
    });
  };
  // para no perder lo que hay a medias en la tarjeta
  const cabeAbrir = (p: Publicacion) => { const f = formatoDe(p.medios); return editando === null && !todos[f].length && (f === 'historia' || !texto.trim()); };
  const abrir = (p: Publicacion) => {
    const f = formatoDe(p.medios);
    if (f !== 'historia') setTexto(p.texto);
    setFormato(f); setTodos((v) => ({ ...v, [f]: p.medios })); setEditando(p.id); setError(''); setAviso('');
    tarjeta.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  };

  // lo escrito se pierde al cerrar la pestaña: el navegador pregunta antes
  const hayCambios = (!!texto.trim() || Object.values(todos).some((m) => m.length) || subiendo) && (!ocupado || avance !== null);
  useEffect(() => soltarLocales, []);
  useEffect(() => {
    if (!hayCambios) return;
    const antes = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', antes);
    return () => removeEventListener('beforeunload', antes);
  }, [hayCambios]);

  return (
    <>
      <Cabeza titulo="Instagram" meta={admin ? undefined : 'Un administrador la revisa y la publica.'} />
      {cuenta.aviso && <p className="aviso">{cuenta.aviso}</p>}
      <div className="ig">
        <div className="ig-armar" ref={tarjeta}>
          <div className="segmento" role="group" aria-label="Qué vas a subir">
            {FORMATOS.map(([f, nombre]) => <button key={f} type="button" aria-pressed={formato === f} disabled={ocupado || subiendo} onClick={() => { setFormato(f); setError(''); setAviso(''); }}>{nombre}</button>)}
          </div>
          <Tarjeta key={editando ?? 'nueva'} formato={formato} otros={Object.values(todos).flat()} cuenta={cuenta} texto={texto} setTexto={setTexto} medios={medios} setMedios={setMedios} trabado={ocupado} setSubiendo={setSubiendo} conIA={conIA} ronda={ronda} web={web} pedido={pedido} atendido={() => setPedido(null)} admin={admin} paraWeb={paraWeb} setParaWeb={setParaWeb}
            otra={editando !== null ? null : historia ? (todos.publicacion.length < MAX_FOTOS ? 'publicacion' : null) : todos.historia.length ? null : 'historia'}
            ponerEn={(f, m) => { setTodos((v) => ({ ...v, [f]: [...v[f], m] })); setFormato(f); }} />
          {avance !== null && <p id="ig-subida" className="ig-avance" role="status">{avance < 1 ? 'Subiendo' : 'Terminando'} {Math.round(avance * 100)} %<i style={{ width: `${avance * 100}%` }} /></p>}
          <p className="error" role="alert">{error}</p>
          <p className="nota" role="status">{aviso}</p>
          {abierta?.programada && <p className="nota">{admin ? 'Si la guardas con cambios, pierde la hora hasta que la programes otra vez.' : 'Si la cambias pierde la hora. Un administrador tiene que programarla otra vez.'}</p>}
          {!vacia && falta && medios.length > 0 && <p className="error">{falta}</p>}
          <div className="acciones">
            {admin && <button type="button" className="boton fuerte" disabled={ocupado || subiendo || !!falta || !cuenta.lista} aria-busy={esperando('publicar')} onClick={() => setConfirmar(true)}>{esperando('publicar') ? 'Enviando…' : cuenta.pagina ? 'Publicar' : 'Publicar en Instagram'}</button>}
            {admin && conReloj && <button type="button" className="boton" disabled={ocupado || subiendo || !!falta || !cuenta.lista} aria-busy={esperando('programar')} onClick={() => setHorario('nueva')}>{esperando('programar') ? 'Programando…' : 'Programar'}</button>}
            <button type="button" className={admin ? 'boton' : 'boton fuerte'} disabled={ocupado || subiendo || !!falta} aria-busy={esperando('guardar')} onClick={guardar}>{esperando('guardar') ? 'Guardando…' : admin ? 'Guardar para después' : 'Enviar para aprobar'}</button>
            {editando !== null && <button type="button" className="texto" disabled={ocupado || subiendo} onClick={() => { limpiar(); setError(''); }}>Dejarla como estaba</button>}
          </div>
        </div>

        <div className="ig-listas">
          {abiertas.length > 0 && <section aria-labelledby="ig-por">
            <h2 id="ig-por">Por publicar</h2>
            <ul className="ig-lista">
              {abiertas.map((p) => (
                <li key={p.id} aria-current={editando === p.id || undefined}>
                  <img src={portadaDe(p.medios[0])} alt="" loading="lazy" />
                  <div>
                    <b>{resumen(p)}</b>
                    {p.estado === 'enviando' ? <Siguiendo id={p.id} admin={admin} mirar={seguirInstagram}>Publicando…</Siguiendo> : <span>{esHistoria(p.medios) && 'Historia. '}{editando === p.id ? 'La estás cambiando' : `La preparó ${p.autor}`}</span>}
                    {p.estado === 'pendiente' && p.programada && <strong>Sale {enTexto(p.programada)}{p.facebook && ', también en Facebook'}</strong>}
                    {p.estado === 'pendiente' && p.fallo && <span className="error">{p.fallo}</span>}
                    {p.estado === 'pendiente' && editando !== p.id && (
                      <div className="acciones chicas">
                        <button type="button" disabled={ocupado || subiendo || !cabeAbrir(p)} title={cabeAbrir(p) ? undefined : 'Primero guarda o publica la que estás armando'} aria-label={`Abrir: ${resumen(p)}`} onClick={() => abrir(p)}>{admin && !p.programada ? 'Revisar y publicar' : 'Cambiar'}</button>
                        {admin && p.programada && <button type="button" disabled={ocupado} aria-busy={esperando(`hora${p.id}`)} aria-label={`Cambiar la hora: ${resumen(p)}`} onClick={() => setHorario(p)}>{esperando(`hora${p.id}`) ? 'Guardando…' : 'Cambiar la hora'}</button>}
                        {(admin || p.mia) && <button type="button" disabled={ocupado} aria-busy={esperando(`no${p.id}`)} aria-label={`Quitar: ${resumen(p)}`} onClick={() => hacer(`no${p.id}`, async () => { const r = await quitarInstagram(p.id); return r.ok ? 'Se quitó.' : r; })}>{esperando(`no${p.id}`) ? 'Quitando…' : 'Quitar'}</button>}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>}
          {faltanEnFacebook.length > 0 && <section aria-labelledby="ig-fb">
            <h2 id="ig-fb">Falta en Facebook</h2>
            <ul className="ig-lista">
              {faltanEnFacebook.map((p) => (
                <li key={p.id}>
                  <img src={portadaDe(p.medios[0])} alt="" loading="lazy" />
                  <div>
                    <b>{resumen(p)}</b>
                    {p.facebook!.fallo ? <><span>Ya salió en Instagram.</span><span className="error">{p.facebook!.fallo}</span></> : <Siguiendo id={p.id} admin={admin} mirar={seguirFacebook}>Ya salió en Instagram. Publicando en Facebook…</Siguiendo>}
                    {admin && p.facebook!.fallo && (
                      <div className="acciones chicas">
                        <button type="button" disabled={ocupado || !cuenta.pagina} aria-busy={esperando(`fb${p.id}`)} aria-label={`Publicar en Facebook: ${resumen(p)}`} onClick={() => hacer(`fb${p.id}`, async () => { const r = await repetirFacebook(p.id); return r.ok ? 'Va en camino a Facebook.' : r; })}>{esperando(`fb${p.id}`) ? 'Enviando…' : 'Publicar en Facebook'}</button>
                        <button type="button" disabled={ocupado} aria-busy={esperando(`sin${p.id}`)} aria-label={`Dejarla así: ${resumen(p)}`} onClick={() => hacer(`sin${p.id}`, async () => { const r = await dejarFacebook(p.id); return r.ok ? 'Se quitó el aviso.' : r; })}>{esperando(`sin${p.id}`) ? 'Quitando el aviso…' : 'Dejarla así'}</button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>}
          {web.ideas.length > 0 && <Ideas ideas={web.ideas} historia={historia} logos={web.logos} trabado={ocupado || subiendo || (historia ? medios.length > 0 : todos.publicacion.length >= MAX_FOTOS)} abrir={(h) => { if (formato === 'reel') setFormato('publicacion'); setPedido(h); }} />}
          {publicadas.length > 0 && (
            <section aria-labelledby="ig-ya">
              <h2 id="ig-ya">Publicadas desde aquí</h2>
              <ul className="ig-hechas">
                {publicadas.map((p) => (
                  <li key={p.id}>
                    <img src={portadaDe(p.medios[0])} alt={resumen(p)} loading="lazy" />
                    <small>{dia(p.publicado!)}{esHistoria(p.medios) && ', historia'}</small>
                    {p.enlace && sigueAhi(p) && <a href={p.enlace} target="_blank" rel="noopener" aria-label={`Ver en Instagram: ${resumen(p)}`}>{p.facebook?.enlace ? 'Instagram' : 'Ver'} <span aria-hidden="true">↗</span></a>}
                    {p.facebook?.enlace && <a href={p.facebook.enlace} target="_blank" rel="noopener" aria-label={`Ver en Facebook: ${resumen(p)}`}>Facebook <span aria-hidden="true">↗</span></a>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      <Suave encima>{confirmar && <Confirmar formato={formato} usuario={cuenta.usuario} pagina={cuenta.pagina} si={publicar} no={() => setConfirmar(false)} />}</Suave>
      <Suave encima>{horario && <Horario usuario={cuenta.usuario} pagina={cuenta.pagina} enFacebook={horario === 'nueva' || !horario.programada || !!horario.facebook} antes={(horario === 'nueva' ? abierta : horario)?.programada ?? null} puesta={horario !== 'nueva'} otras={abiertas.filter((p) => p.programada && p.id !== (horario === 'nueva' ? editando : horario.id)).map((p) => p.programada!)} si={programar} no={() => setHorario(null)} />}</Suave>
    </>
  );
}

/** El servidor la termina solo. Esto únicamente mira cómo va para enseñarlo. */
function Siguiendo({ id, admin, mirar: preguntar, children }: { id: number; admin: boolean; /** true: ya terminó. */ mirar: (id: number) => Promise<boolean>; children: ReactNode }) {
  useEffect(() => {
    if (!admin) return;
    let vivo = true, reloj: ReturnType<typeof setTimeout>, espera = 3000;
    const mirar = async () => {
      const termino = await preguntar(id).catch(() => false);
      if (!vivo || termino) return;
      espera = Math.min(10000, espera * 1.4);
      reloj = setTimeout(mirar, espera);
    };
    reloj = setTimeout(mirar, 1500);
    return () => { vivo = false; clearTimeout(reloj); };
  }, [id, admin, preguntar]);
  return <span role="status">{children} Puedes cerrar el panel: sigue sola.</span>;
}

/** Va en la confirmación: ahí se decide a dónde sale. */
const TambienFacebook = ({ pagina, si, poner }: { pagina: string; si: boolean; poner: (s: boolean) => void }) => (
  <label className="ig-fb"><input type="checkbox" checked={si} onChange={(e) => poner(e.target.checked)} /><span>También en Facebook, en la página <b>{pagina}</b></span></label>
);

type Cuando = { fecha: string; hora: string };
/** "hoy a las…" se lee solo; un día con nombre lleva "el". */
const enTexto = (iso: string) => { const t = diceHora(iso); return /^(hoy|mañana)/.test(t) ? t : `el ${t}`; };

function Horario({ usuario, pagina, enFacebook, antes, puesta, otras, si, no }: { usuario: string | null; pagina: string | null; enFacebook: boolean; antes: string | null; puesta: boolean; otras: string[]; si: (c: Cuando | null, facebook?: boolean) => void; no: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  // las 7 de la noche, cuando más gente está en el celular; se cambia con un toque
  const [c, setC] = useState<Cuando>(() => (antes ? deInstante(antes) : { fecha: sumarDias(hoy(), 1), hora: '19:00' })), [tocado, setTocado] = useState(false), [fb, setFb] = useState(enFacebook);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  const mal = problemaHora(c.fecha, c.hora), cerca = mal ? undefined : otras.find((o) => deInstante(o).fecha === c.fecha);
  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="ig-hora" onCancel={(e) => { e.preventDefault(); no(); }}>
      <form onSubmit={(e) => { e.preventDefault(); setTocado(true); if (!problemaHora(c.fecha, c.hora)) si(c, pagina ? fb : undefined); }} noValidate>
        <h2 id="ig-hora">¿Cuándo sale?</h2>
        <div className="ig-cuando">
          <div className="campo"><label htmlFor="ig-dia">Día</label><input id="ig-dia" type="date" required min={hoy()} max={sumarDias(hoy(), MAX_DIAS_PROGRAMADA)} value={c.fecha} onChange={(e) => { setTocado(true); setC({ ...c, fecha: e.target.value }); }} /></div>
          <div className="campo"><label htmlFor="ig-min">Hora</label><input id="ig-min" type="time" required value={c.hora} onChange={(e) => { setTocado(true); setC({ ...c, hora: e.target.value }); }} /></div>
        </div>
        <p role="status" className={mal && tocado ? 'error' : undefined}>{mal ? tocado && mal : <>Sale {enTexto(aInstante(c.fecha, c.hora).toISOString())} en <b>@{usuario}</b>{pagina && fb && ' y después en Facebook'}, aunque nadie tenga el panel abierto.{cerca && ` Ese día ya hay otra, ${enTexto(cerca).replace(/^.* a la/, 'a la')}`}</>}</p>
        {pagina && <TambienFacebook pagina={pagina} si={fb} poner={setFb} />}
        {!puesta && <p>Revisa que las personas que salen estén de acuerdo, y con los niños, sus padres.</p>}
        <div className="acciones"><button type="button" className="boton" onClick={no}>Volver</button><button type="submit" className="boton fuerte">{puesta ? 'Guardar' : 'Programar'}</button></div>
        {puesta && <button type="button" className="texto" onClick={() => si(null, pagina ? false : undefined)}>Quitarle la hora</button>}
      </form>
    </dialog>
  );
}

function Confirmar({ usuario, pagina, formato, si, no }: { usuario: string | null; pagina: string | null; formato: Formato; si: (facebook?: boolean) => void; no: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null), [fb, setFb] = useState(true);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="ig-conf" onCancel={(e) => { e.preventDefault(); no(); }}>
      <h2 id="ig-conf">{{ publicacion: '¿Publicarla ahora?', historia: '¿Publicar la historia?', reel: '¿Publicar el reel?' }[formato]}</h2>
      <p>Sale enseguida en <b>@{usuario}</b> para todos los que siguen la cuenta{formato === 'historia' && ', durante 24 horas'}. Desde el panel no se puede deshacer: para borrarla hay que entrar a Instagram{pagina && fb && ' y a Facebook'}.</p>
      {pagina && <TambienFacebook pagina={pagina} si={fb} poner={setFb} />}
      <p>Revisa que las personas que salen estén de acuerdo, y con los niños, sus padres.</p>
      <div className="acciones"><button type="button" className="boton" onClick={no}>Todavía no</button><button type="button" className="boton fuerte" onClick={() => si(pagina ? fb : undefined)}>Publicar</button></div>
    </dialog>
  );
}

type PropsTarjeta = {
  formato: Formato; /** Lo que hay en todos los formatos. */ otros: MedioIG[];
  cuenta: Props['cuenta']; texto: string; setTexto: (t: string) => void;
  medios: MedioIG[]; setMedios: (f: (m: MedioIG[]) => MedioIG[]) => void; trabado: boolean; setSubiendo: (s: boolean) => void; conIA: boolean; ronda: number; web: Web;
  pedido: Hoja | null; atendido: () => void; admin: boolean;
  /** El otro formato, si todavía cabe algo en él. */ otra: Formato | null; ponerEn: (f: Formato, m: MedioIG) => void;
  paraWeb: string[]; setParaWeb: (f: (v: string[]) => string[]) => void;
};

/** La publicación tal como sale: se toca la foto para ponerla y se escribe el texto en su sitio. */
function Tarjeta({ formato, otros, cuenta, texto, setTexto, medios, setMedios, trabado, setSubiendo, conIA, ronda, web, pedido, atendido, admin, paraWeb, setParaWeb, otra, ponerEn }: PropsTarjeta) {
  const entrada = useRef<HTMLInputElement>(null), entradaAudio = useRef<HTMLInputElement>(null), campo = useRef<HTMLTextAreaElement>(null), idTexto = useId(), idAlt = useId();
  const [ver, setVer] = useState(0), [avance, setAvance] = useState<number | null>(null), [error, setError] = useState('');
  const [clip, setClip] = useState<VideoAbierto | null>(null), [abriendo, setAbriendo] = useState(false), [audio, setAudio] = useState<AudioAbierto | null>(null);
  // Next manda las acciones de una en una: mientras la IA escribe, subir o guardar se quedarían esperando
  const [escribiendo, empezarTexto] = useTransition();
  // al cerrar el editor lo empezado se queda como estaba. "cual" es la foto que se está cambiando
  const [mesa, setMesa] = useState<Hoja | null>(null), [estudio, setEstudio] = useState<{ cual: number | null; archivos: File[] } | null>(null);
  const n = Math.min(ver, Math.max(0, medios.length - 1)), actual = medios[n], propias = propiasDe(actual).map((c) => c.src), ocupada = avance !== null || abriendo, quieta = ocupada || trabado || escribiendo;
  const historia = formato === 'historia', caben = formato === 'publicacion' ? MAX_FOTOS - medios.length : 1 - medios.length;
  // la foto de la historia, también cuando ya tiene música
  const base = !historia || !actual ? undefined : esVideoIG(actual) ? actual.base : actual, conMusica = !!base && esVideoIG(actual);

  useEffect(() => { setSubiendo(ocupada || escribiendo || !!clip || !!audio || !!estudio); }, [ocupada, escribiendo, clip, audio, estudio, setSubiendo]);

  useEffect(() => {
    if (!pedido) return;
    setError(''); setMesa(pedido); setEstudio({ cual: null, archivos: [] });
    atendido();
  }, [pedido, atendido]);

  async function elegirVideo(archivo?: File) {
    if (!archivo) return;
    setEstudio(null); setMesa(null); setError(''); setAbriendo(true);
    try { setClip(await abrirVideo(archivo, true)); } catch (e) { setError((e as Error).message); }
    setAbriendo(false);
  }
  const usarClip = async (t: Tramo) => {
    const { archivo, url } = clip!;
    URL.revokeObjectURL(url); setClip(null); setAvance(0);
    try {
      const { video, poster } = await prepararReel(archivo, t, setAvance);
      setMedios(() => [{ video, poster, ...(historia && { historia: true }) }]);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo preparar.'); } finally { setAvance(null); }
  };
  async function elegirAudio(archivo?: File) {
    if (!archivo) return;
    setError(''); setAbriendo(true);
    try {
      const nuevo = await abrirAudio(archivo);
      if (audio) URL.revokeObjectURL(audio.url);
      setAudio(nuevo);
    } catch (e) { cerrarAudio(); setError((e as Error).message); }
    setAbriendo(false);
  }
  const cerrarAudio = () => { if (audio) URL.revokeObjectURL(audio.url); setAudio(null); };
  const ponerMusica = async (f: Fragmento) => {
    const { archivo } = audio!, { foto, alt, ...resto } = base!;
    cerrarAudio(); setAvance(0);
    try {
      const { video, poster } = await prepararConMusica(await cargarFoto(foto), archivo, f, setAvance);
      setMedios(() => [{ video, poster, historia: true, base: { foto, alt, ...(resto.diseno && { diseno: resto.diseno }) } }]);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo preparar.'); } finally { setAvance(null); }
  };
  const quitarMusica = () => setMedios(() => [{ ...base!, historia: true }]);
  const editar = (cual: number | null) => {
    setError('');
    const m = cual === null ? undefined : medios[cual];
    if (m && !esVideoIG(m)) setMesa(m.diseno ?? { ...SOLA, capas: SOLA.capas.map((c) => ({ ...c, src: m.foto })) as Hoja['capas'] });
    // lo que se hizo para otro formato sirve de punto de partida
    else if (!mesa) setMesa((!medios.length && otros.map(fotoDe).find((o) => o?.diseno)?.diseno) || SOLA);
    setEstudio({ cual, archivos: [] });
  };
  // no se sube nada: eso pasa al guardar o publicar
  const usarDiseno = ({ imagen, hoja, formato: tamano, resto }: Resultado) => {
    const { cual } = estudio!, esta = tamano === 'historia' ? 'historia' : 'publicacion', antes = cual === null ? undefined : medios[cual];
    // la descripción escrita a mano se conserva mientras siga siendo la misma foto
    const misma = antes && !esVideoIG(antes) && antes.diseno && !textosDe(antes.diseno).length && fotosDe(antes.diseno)[0]?.src === fotosDe(hoja)[0]?.src;
    const m: MedioIG = { foto: urlLocal(imagen), alt: leidoDe(hoja, MAX_ALT) || (misma ? antes.alt : ''), diseno: conFuentes(hoja), ...(esta === 'historia' && { historia: true }) };
    // se terminó en el otro tamaño: va a ese formato y lo que había aquí se queda
    if (esta !== formato) { ponerEn(esta, m); setMesa(null); return setEstudio(null); }
    setMedios((v) => (cual === null ? [...v, m] : v.map((x, i) => (i === cual ? m : x))));
    setVer(cual ?? medios.length);
    if (resto.length) { setMesa({ ...hoja, capas: hoja.capas.map((c) => (c.tipo === 'foto' && !c.imagen ? { ...c, src: null, zoom: 1 } : c)) }); setEstudio({ cual: null, archivos: resto }); } else { setMesa(null); setEstudio(null); }
  };
  const mover = (d: number) => { setMedios((v) => { const s = [...v]; [s[n], s[n + d]] = [s[n + d], s[n]]; return s; }); setVer(n + d); };
  const quitar = () => { setMedios((v) => v.filter((_, i) => i !== n)); setVer(Math.max(0, n - 1)); };

  return (
    <div className="ig-tarjeta">
      <div className="ig-cuenta">{cuenta.retrato ? <img src={cuenta.retrato} alt="" referrerPolicy="no-referrer" /> : <img src={web.logos.principal} alt="" className="logo" />}<b>{cuenta.usuario ?? 'Tu cuenta de Instagram'}</b></div>
      {actual ? (
        <div className={`ig-medio${esVideoIG(actual) ? ' video' : ''}${historia ? ' historia' : ''}`}>
          {esVideoIG(actual) ? <video key={actual.video} src={actual.video} poster={actual.poster} controls playsInline preload="none" /> : <img src={actual.foto} alt={actual.alt || `Foto ${n + 1}`} />}
        </div>
      ) : (
        <button type="button" className="ig-medio ig-nuevo" disabled={quieta} onClick={() => (formato === 'reel' ? entrada.current?.click() : editar(null))}>{mesa && formato !== 'reel' ? 'Seguir editando' : AGREGAR[formato][0]}<small>{AGREGAR[formato][1]}</small></button>
      )}
      {ocupada && <p className="ig-avance" role="status">{avance === null ? 'Abriendo…' : `${avance < 1 ? 'Preparando' : 'Terminando'} ${Math.round(avance * 100)} %`}<i style={{ width: `${(avance ?? 0) * 100}%` }} /></p>}
      <input ref={entrada} type="file" hidden aria-label="Video para el reel" accept="video/*" onChange={(e) => { elegirVideo(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={entradaAudio} type="file" hidden aria-label="Música para la historia" accept="audio/*,video/*" onChange={(e) => { elegirAudio(e.target.files?.[0]); e.target.value = ''; }} />
      {actual && (
        <div className="ig-tira">
          {!esVideoIG(actual) && !historia && medios.map((m, i) => <button key={portadaDe(m)} type="button" className="ig-mini" aria-pressed={i === n} aria-label={`Ver la foto ${i + 1}`} onClick={() => setVer(i)}><img src={portadaDe(m)} alt="" /></button>)}
          {caben > 0 && <button type="button" className="ig-mini mas" disabled={quieta} aria-label="Agregar más fotos" onClick={() => editar(null)}>+</button>}
          <div className="acciones chicas">
            {!esVideoIG(actual) && <button type="button" disabled={quieta} onClick={() => editar(n)}>Editar</button>}
            {base && <button type="button" disabled={quieta} onClick={() => entradaAudio.current?.click()}>{conMusica ? 'Cambiar la música' : 'Poner música'}</button>}
            {conMusica && <button type="button" disabled={quieta} onClick={quitarMusica}>Quitar la música</button>}
            {medios.length > 1 && <button type="button" disabled={!n || quieta} onClick={() => mover(-1)}>Antes</button>}
            {medios.length > 1 && <button type="button" disabled={n === medios.length - 1 || quieta} onClick={() => mover(1)}>Después</button>}
            <button type="button" disabled={quieta} onClick={quitar}>Quitar {esVideoIG(actual) && !conMusica ? 'el video' : 'la foto'}</button>
          </div>
        </div>
      )}
      <p className="error" role="alert">{error}</p>
      {historia ? <p className="ig-aviso">En las historias Instagram no pone texto aparte. Se quita sola a las 24 horas.</p> : <div className="ig-texto">
        <label htmlFor={idTexto} className="oculto">Texto de la publicación</label>
        <textarea ref={campo} id={idTexto} rows={3} value={texto} disabled={trabado} placeholder="Escribe el texto. Puedes usar # y @" onChange={(e) => setTexto(e.target.value)} />
        {texto.length > MAX_TEXTO - 200 && <small>{texto.length} de {MAX_TEXTO} letras</small>}
        {porCompletar(texto) && <small>Falta completar {porCompletar(texto)} antes de publicar.</small>}
        {etiquetasEn(texto) > BUENAS_ETIQUETAS && <small>Lleva {etiquetasEn(texto)} etiquetas. Con 3 a 5 bien elegidas llega a más gente.</small>}
        {conIA && <div className="ig-ia"><ConIA value={SIN_GUARDAR}><Retoque key={`retoque${ronda}`} campo={campo} clase="instagram" nombre="Texto de la publicación" max={MAX_TEXTO} valor={texto} trabado={trabado || ocupada || escribiendo}
          foto={() => ({ poner: setTexto, volver: () => setTexto(texto) })} tarjeta={() => tarjetaDe(formato, medios)} /></ConIA></div>}
      </div>}
      {conIA && <Ayuda key={`ayuda${ronda}`} formato={formato} medios={medios} texto={texto} setTexto={setTexto} campo={campo} trabado={trabado || ocupada} escribiendo={escribiendo} empezar={empezarTexto} />}
      {actual && !esVideoIG(actual) && !historia && (
        <div className="campo"><label htmlFor={idAlt}>Qué se ve{medios.length > 1 && ` en la foto ${n + 1}`}</label>
          <input id={idAlt} value={actual.alt} maxLength={MAX_ALT} disabled={trabado} placeholder="Una joven canta en el culto" onChange={(e) => setMedios((v) => v.map((m, i) => (i === n ? { ...m, alt: e.target.value } : m)))} />
          <small>No se ve en la publicación. Instagram se lo lee a las personas ciegas.</small>
        </div>
      )}
      {propias.length > 0 && (
        <div className="ig-web">
          <label htmlFor="ig-para-web"><input id="ig-para-web" type="checkbox" checked={propias.every((f) => paraWeb.includes(f))} disabled={trabado} onChange={(e) => { const si = e.target.checked; setParaWeb((v) => [...v.filter((f) => !propias.includes(f)), ...(si ? propias : [])]); }} />Guardar también para la web</label>
          <small>{admin ? 'Va a Reserva ya aprobada, sin el diseño: la web puede usarla en la portada.' : 'Va a Reserva, sin el diseño. Un administrador la aprueba.'} Si no, se borra cuando salga en Instagram.</small>
        </div>
      )}
      <Suave encima>{estudio && mesa && <Editor key={`editor${estudio.archivos.length}`} inicial={mesa} propio={historia ? 'historia' : 'post'} otro={otra === 'historia' ? 'historia' : otra === 'publicacion' ? 'post' : null} web={web} admin={admin} archivos={estudio.archivos} caben={estudio.cual === null ? caben : 1} cambiando={estudio.cual !== null} usar={usarDiseno} conVideo={elegirVideo} cerrar={(h) => { setMesa(estudio.cual === null ? h : null); setEstudio(null); }} />}</Suave>
      <Suave encima>{audio && base && <ElegirMusica key={audio.url} audio={audio} foto={base.foto} tope={SEGUNDOS_VIDEO} usar={ponerMusica} cancelar={cerrarAudio} otro={() => entradaAudio.current?.click()} />}</Suave>
      <Suave encima>{clip && <RecortadorVideo video={clip} razon={RAZON_VIDEO} tope={SEGUNDOS_VIDEO} nota={historia ? 'Va con su sonido.' : 'Sale como reel, con su sonido.'} usar={usarClip} cancelar={() => { URL.revokeObjectURL(clip.url); setClip(null); }} />}</Suave>
    </div>
  );
}
