'use client';

import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { enviarInstagram, guardarInstagram, programarInstagram, quitarInstagram, seguirInstagram, type Fallo } from '@/app/(panel)/panel/acciones';
import { disenoInicial, leido, type Diseno, type FotoWeb, type Traido } from '@/contenido/diseno';
import { esHistoria, esVideoIG, MAX_ALT, MAX_FOTOS, MAX_TEXTO, problema, RAZON_FOTO, RAZON_VIDEO, SEGUNDOS_VIDEO, type MedioIG } from '@/contenido/instagram';
import { hoy, sumarDias } from '@/contenido/actividades';
import { aInstante, deInstante, diceHora, MAX_DIAS_PROGRAMADA, problemaHora } from '@/contenido/programar';
import type { leerInstagram, Publicacion } from '@/servidor/instagram';
import { Cabeza } from './Cabeza';
import type { Mesa } from './Estudio';
import { Recortador } from './Recortador';
import { RecortadorVideo } from './RecortadorVideo';
import { abrirFoto, abrirVideo, subirDiseno, subirFotoIG, subirTramo, type Corte, type VideoAbierto } from './subir';
import type { Tramo } from './video';

const Estudio = dynamic(() => import('./Estudio'), { ssr: false });

/** Lo que el estudio puede traer de la web. */
type Web = { traidos: Traido[]; fotos: FotoWeb[]; logo: string; hoy: NonNullable<Diseno['fecha']> };
type Props = NonNullable<Awaited<ReturnType<typeof leerInstagram>>> & { admin: boolean; web: Web };

const dia = (iso: string) => new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'short', timeZone: 'America/Santo_Domingo' }).format(new Date(iso));
const portada = (m: MedioIG) => (esVideoIG(m) ? m.poster : m.foto);
const resumen = (p: Publicacion) => {
  const [m] = p.medios, titulo = 'diseno' in m && m.diseno?.titulo.replace(/\s+/g, ' ');
  return (esHistoria(p.medios) ? '' : p.texto.split('\n')[0].slice(0, 90)) || titulo || (esVideoIG(m) ? 'Video sin texto' : 'Foto sin texto');
};
/** Instagram quita las historias a las 24 horas: después el enlace no lleva a nada. */
const sigueAhi = (p: Publicacion) => !esHistoria(p.medios) || Date.now() - Date.parse(p.publicado!) < 86400000;

export function Instagram({ cuenta, abiertas, publicadas, conReloj, admin, web }: Props) {
  const [texto, setTexto] = useState(''), [medios, setMedios] = useState<MedioIG[]>([]);
  // la pendiente que se está cambiando, o null si es nueva
  const [editando, setEditando] = useState<number | null>(null);
  const [error, setError] = useState(''), [aviso, setAviso] = useState('');
  // "nueva" es la de la tarjeta; si no, una de la lista a la que se le cambia la hora
  const [confirmar, setConfirmar] = useState(false), [horario, setHorario] = useState<Publicacion | 'nueva' | null>(null), [subiendo, setSubiendo] = useState(false);
  const [ocupado, empezar] = useTransition(), [cual, setCual] = useState('');
  const esperando = (id: string) => ocupado && cual === id;
  const tarjeta = useRef<HTMLDivElement>(null);

  const vacia = !texto.trim() && !medios.length, falta = problema(texto, medios);
  const limpiar = () => { setTexto(''); setMedios([]); setEditando(null); };
  const hacer = (id: string, tarea: () => Promise<string | Fallo>) => {
    setCual(id); setError(''); setAviso('');
    empezar(async () => {
      try {
        const r = await tarea();
        if (typeof r === 'string') setAviso(r); else setError(r.error);
      } catch { setError('No hay conexión. Vuelve a cargar la página para ver cómo quedó.'); }
    });
  };
  const guardar = () => hacer('guardar', async () => {
    const r = await guardarInstagram(editando, { texto, medios });
    if (!r.ok) return r;
    limpiar();
    return admin ? 'Quedó en Por publicar.' : 'Lista. Un administrador la revisa y la publica.';
  });
  const publicar = () => {
    setConfirmar(false);
    hacer('publicar', async () => {
      const r = await guardarInstagram(editando, { texto, medios });
      if (!r.ok) return r;
      // ya está guardada: si Instagram falla, queda en Por publicar con el motivo
      limpiar();
      const e = await enviarInstagram(r.id, r.revision);
      return e.ok ? 'Va en camino a Instagram.' : e;
    });
  };
  const programar = (cuando: Cuando | null) => {
    const cual = horario!;
    setHorario(null);
    hacer(cual === 'nueva' ? 'programar' : `hora${cual.id}`, async () => {
      const r = cual === 'nueva' ? await guardarInstagram(editando, { texto, medios }) : { ok: true as const, id: cual.id, revision: cual.revision };
      if (!r.ok) return r;
      if (cual === 'nueva') limpiar();
      const e = await programarInstagram(r.id, r.revision, cuando);
      return e.ok ? (cuando ? `Sale sola ${enTexto(aInstante(cuando.fecha, cuando.hora).toISOString())}` : 'Ya no tiene hora. Quedó en Por publicar.') : e;
    });
  };
  const abierta = abiertas.find((p) => p.id === editando);
  const abrir = (p: Publicacion) => {
    setTexto(p.texto); setMedios(p.medios); setEditando(p.id); setError(''); setAviso('');
    tarjeta.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  };

  // lo escrito se pierde al cerrar la pestaña: el navegador pregunta antes
  const hayCambios = (!vacia || subiendo) && !ocupado;
  useEffect(() => {
    if (!hayCambios) return;
    const antes = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', antes);
    return () => removeEventListener('beforeunload', antes);
  }, [hayCambios]);

  return (
    <>
      <Cabeza titulo="Instagram" meta={admin ? 'Arma la publicación como se verá en Instagram y publícala desde aquí.' : 'Arma la publicación como se verá en Instagram. Un administrador la revisa y la publica.'} />
      {cuenta.aviso && <p className="aviso">{cuenta.aviso}</p>}
      <div className="ig">
        <div className="ig-armar" ref={tarjeta}>
          <Tarjeta key={editando ?? 'nueva'} cuenta={cuenta} texto={texto} setTexto={setTexto} medios={medios} setMedios={setMedios} trabado={ocupado} setSubiendo={setSubiendo} web={web} />
          <p className="error" role="alert">{error}</p>
          <p className="nota" role="status">{aviso}</p>
          {abierta?.programada && <p className="nota">{admin ? 'Si la guardas con cambios, pierde la hora hasta que la programes otra vez.' : 'Si la cambias pierde la hora. Un administrador tiene que programarla otra vez.'}</p>}
          {!vacia && falta && medios.length > 0 && <p className="error">{falta}</p>}
          <div className="acciones">
            {admin && <button type="button" className="boton fuerte" disabled={ocupado || subiendo || !!falta || !cuenta.lista} aria-busy={esperando('publicar')} onClick={() => setConfirmar(true)}>{esperando('publicar') ? 'Enviando…' : 'Publicar en Instagram'}</button>}
            {admin && conReloj && <button type="button" className="boton" disabled={ocupado || subiendo || !!falta || !cuenta.lista} aria-busy={esperando('programar')} onClick={() => setHorario('nueva')}>{esperando('programar') ? 'Programando…' : 'Programar'}</button>}
            <button type="button" className={admin ? 'boton' : 'boton fuerte'} disabled={ocupado || subiendo || !!falta} aria-busy={esperando('guardar')} onClick={guardar}>{esperando('guardar') ? 'Guardando…' : admin ? 'Guardar para después' : 'Enviar para aprobar'}</button>
            {editando !== null && <button type="button" className="texto" disabled={ocupado || subiendo} onClick={() => { limpiar(); setError(''); }}>Dejarla como estaba</button>}
          </div>
        </div>

        <div className="ig-listas">
          <section aria-labelledby="ig-por">
            <h2 id="ig-por">Por publicar</h2>
            {abiertas.length ? (
              <ul className="ig-lista">
                {abiertas.map((p) => (
                  <li key={p.id} aria-current={editando === p.id || undefined}>
                    <img src={portada(p.medios[0])} alt="" loading="lazy" />
                    <div>
                      <b>{resumen(p)}</b>
                      {p.estado === 'enviando' ? <Siguiendo id={p.id} admin={admin} /> : <span>{esHistoria(p.medios) && 'Historia. '}{editando === p.id ? 'La estás cambiando' : `La preparó ${p.autor}`}</span>}
                      {p.estado === 'pendiente' && p.programada && <strong>Sale {enTexto(p.programada)}</strong>}
                      {p.estado === 'pendiente' && p.fallo && <span className="error">{p.fallo}</span>}
                      {p.estado === 'pendiente' && editando !== p.id && (
                        <div className="acciones chicas">
                          {/* para no perder lo que hay a medias en la tarjeta */}
                          <button type="button" disabled={ocupado || subiendo || !vacia} title={vacia ? undefined : 'Primero guarda o publica la que estás armando'} aria-label={`Abrir: ${resumen(p)}`} onClick={() => abrir(p)}>{admin && !p.programada ? 'Revisar y publicar' : 'Cambiar'}</button>
                          {admin && p.programada && <button type="button" disabled={ocupado} aria-busy={esperando(`hora${p.id}`)} aria-label={`Cambiar la hora: ${resumen(p)}`} onClick={() => setHorario(p)}>{esperando(`hora${p.id}`) ? 'Guardando…' : 'Cambiar la hora'}</button>}
                          {(admin || p.mia) && <button type="button" disabled={ocupado} aria-busy={esperando(`no${p.id}`)} aria-label={`Quitar: ${resumen(p)}`} onClick={() => hacer(`no${p.id}`, async () => { const r = await quitarInstagram(p.id); return r.ok ? 'Se quitó.' : r; })}>{esperando(`no${p.id}`) ? 'Quitando…' : 'Quitar'}</button>}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="nota">No hay ninguna esperando.</p>}
          </section>
          {publicadas.length > 0 && (
            <section aria-labelledby="ig-ya">
              <h2 id="ig-ya">Publicadas desde aquí</h2>
              <ul className="ig-hechas">
                {publicadas.map((p) => (
                  <li key={p.id}>
                    <img src={portada(p.medios[0])} alt={resumen(p)} loading="lazy" />
                    <small>{dia(p.publicado!)}{esHistoria(p.medios) && ', historia'}</small>
                    {p.enlace && sigueAhi(p) && <a href={p.enlace} target="_blank" rel="noopener" aria-label={`Ver en Instagram: ${resumen(p)}`}>Ver <span aria-hidden="true">↗</span></a>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      {confirmar && <Confirmar historia={esHistoria(medios)} usuario={cuenta.usuario} si={publicar} no={() => setConfirmar(false)} />}
      {horario && <Horario usuario={cuenta.usuario} antes={(horario === 'nueva' ? abierta : horario)?.programada ?? null} puesta={horario !== 'nueva'} otras={abiertas.filter((p) => p.programada && p.id !== (horario === 'nueva' ? editando : horario.id)).map((p) => p.programada!)} si={programar} no={() => setHorario(null)} />}
    </>
  );
}

/** El servidor la termina solo. Esto únicamente mira cómo va para enseñarlo. */
function Siguiendo({ id, admin }: { id: number; admin: boolean }) {
  useEffect(() => {
    if (!admin) return;
    let vivo = true, reloj: ReturnType<typeof setTimeout>, espera = 3000;
    const mirar = async () => {
      const termino = await seguirInstagram(id).catch(() => false);
      if (!vivo || termino) return;
      espera = Math.min(10000, espera * 1.4);
      reloj = setTimeout(mirar, espera);
    };
    reloj = setTimeout(mirar, 1500);
    return () => { vivo = false; clearTimeout(reloj); };
  }, [id, admin]);
  return <span role="status">Publicando… Puedes cerrar el panel: sigue sola.</span>;
}

type Cuando = { fecha: string; hora: string };
/** "hoy a las…" se lee solo; un día con nombre lleva "el". */
const enTexto = (iso: string) => { const t = diceHora(iso); return /^(hoy|mañana)/.test(t) ? t : `el ${t}`; };

function Horario({ usuario, antes, puesta, otras, si, no }: { usuario: string | null; antes: string | null; puesta: boolean; otras: string[]; si: (c: Cuando | null) => void; no: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  // las 7 de la noche, cuando más gente está en el celular; se cambia con un toque
  const [c, setC] = useState<Cuando>(() => (antes ? deInstante(antes) : { fecha: sumarDias(hoy(), 1), hora: '19:00' })), [tocado, setTocado] = useState(false);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  const mal = problemaHora(c.fecha, c.hora), cerca = mal ? undefined : otras.find((o) => deInstante(o).fecha === c.fecha);
  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="ig-hora" onCancel={(e) => { e.preventDefault(); no(); }}>
      <form onSubmit={(e) => { e.preventDefault(); setTocado(true); if (!problemaHora(c.fecha, c.hora)) si(c); }} noValidate>
        <h2 id="ig-hora">¿Cuándo sale?</h2>
        <div className="ig-cuando">
          <div className="campo"><label htmlFor="ig-dia">Día</label><input id="ig-dia" type="date" required min={hoy()} max={sumarDias(hoy(), MAX_DIAS_PROGRAMADA)} value={c.fecha} onChange={(e) => { setTocado(true); setC({ ...c, fecha: e.target.value }); }} /></div>
          <div className="campo"><label htmlFor="ig-min">Hora</label><input id="ig-min" type="time" required value={c.hora} onChange={(e) => { setTocado(true); setC({ ...c, hora: e.target.value }); }} /></div>
        </div>
        <p role="status" className={mal && tocado ? 'error' : undefined}>{mal ? tocado && mal : <>Sale {enTexto(aInstante(c.fecha, c.hora).toISOString())} en <b>@{usuario}</b>, aunque nadie tenga el panel abierto.{cerca && ` Ese día ya hay otra, ${enTexto(cerca).replace(/^.* a la/, 'a la')}`}</>}</p>
        {!puesta && <p>Revisa que las personas que salen estén de acuerdo, y con los niños, sus padres.</p>}
        <div className="acciones"><button type="button" className="boton" onClick={no}>Volver</button><button type="submit" className="boton fuerte">{puesta ? 'Guardar' : 'Programar'}</button></div>
        {puesta && <button type="button" className="texto" onClick={() => si(null)}>Quitarle la hora</button>}
      </form>
    </dialog>
  );
}

function Confirmar({ usuario, historia, si, no }: { usuario: string | null; historia: boolean; si: () => void; no: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return (
    <dialog ref={dialogo} className="dialogo" aria-labelledby="ig-conf" onCancel={(e) => { e.preventDefault(); no(); }}>
      <h2 id="ig-conf">{historia ? '¿Publicar la historia?' : '¿Publicarla ahora?'}</h2>
      <p>Sale enseguida en <b>@{usuario}</b> para todos los que siguen la cuenta{historia && ', durante 24 horas'}. Desde el panel no se puede deshacer: para borrarla hay que entrar a Instagram.</p>
      <p>Revisa que las personas que salen estén de acuerdo, y con los niños, sus padres.</p>
      <div className="acciones"><button type="button" className="boton" onClick={no}>Todavía no</button><button type="button" className="boton fuerte" onClick={si}>Publicar</button></div>
    </dialog>
  );
}

type PropsTarjeta = {
  cuenta: Props['cuenta']; texto: string; setTexto: (t: string) => void;
  medios: MedioIG[]; setMedios: (f: (m: MedioIG[]) => MedioIG[]) => void; trabado: boolean; setSubiendo: (s: boolean) => void; web: Web;
};

/** La publicación tal como sale: se toca la foto para ponerla y se escribe el texto en su sitio. */
function Tarjeta({ cuenta, texto, setTexto, medios, setMedios, trabado, setSubiendo, web }: PropsTarjeta) {
  const entrada = useRef<HTMLInputElement>(null), idTexto = useId(), idAlt = useId();
  const [ver, setVer] = useState(0), [avance, setAvance] = useState<number | null>(null), [error, setError] = useState('');
  // las fotos elegidas se acomodan una por una
  const [cola, setCola] = useState<File[]>([]), [foto, setFoto] = useState<ImageBitmap | null>(null), [clip, setClip] = useState<VideoAbierto | null>(null);
  const [abriendo, setAbriendo] = useState(false);
  // al cerrar el estudio el diseño se queda como estaba; "cual" es el que se está cambiando
  const [mesa, setMesa] = useState<Mesa | null>(null), [estudio, setEstudio] = useState<{ cual: number | null } | null>(null);
  const n = Math.min(ver, Math.max(0, medios.length - 1)), actual = medios[n], ocupada = avance !== null || abriendo;
  const historia = esHistoria(medios), caben = medios.some(esVideoIG) || historia ? 0 : MAX_FOTOS - medios.length;

  useEffect(() => { setSubiendo(ocupada || !!foto || !!clip || !!estudio); }, [ocupada, foto, clip, estudio, setSubiendo]);

  async function siguiente(archivos: File[]) {
    const [uno, ...resto] = archivos;
    setCola(resto);
    if (!uno) return;
    setAbriendo(true);
    try { setFoto(await abrirFoto(uno)); } catch (e) { setError((e as Error).message); setCola([]); }
    setAbriendo(false);
  }
  async function elegir(lista: File[]) {
    if (!lista.length) return;
    setError('');
    const video = lista.find((a) => a.type.startsWith('video/'));
    if (!video) {
      if (lista.length > caben) setError(`Caben ${MAX_FOTOS} fotos. Se tomaron las primeras.`);
      return siguiente(lista.slice(0, caben));
    }
    if (medios.length || lista.length > 1) return setError('El video va solo, sin fotos.');
    setAbriendo(true);
    try { setClip(await abrirVideo(video, true)); } catch (e) { setError((e as Error).message); }
    setAbriendo(false);
  }
  async function subir(tarea: () => Promise<MedioIG>) {
    setAvance(0);
    try { const m = await tarea(); setMedios((v) => [...v, m]); setVer(medios.length); return true; } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo subir.'); return false; } finally { setAvance(null); }
  }
  const usarFoto = async (corte: Corte) => {
    const f = foto!, faltan = cola;
    setFoto(null);
    const bien = await subir(async () => { try { return { foto: await subirFotoIG(f, corte, setAvance), alt: '' }; } finally { f.close(); } });
    if (bien) siguiente(faltan); else setCola([]);
  };
  const usarClip = (t: Tramo) => {
    const { archivo, url } = clip!;
    URL.revokeObjectURL(url); setClip(null);
    subir(async () => { const { video, poster } = await subirTramo(archivo, t, setAvance, true); return { video, poster }; });
  };
  const disenar = (cual: number | null) => {
    const m = cual === null ? null : medios[cual];
    setError('');
    if (m && 'diseno' in m && m.diseno) setMesa({ d: m.diseno, historia: !!m.historia, propia: null });
    else setMesa((v) => v ?? { d: disenoInicial(web.traidos, web.fotos), historia: false, propia: null });
    setEstudio({ cual });
  };
  const usarDiseno = async (imagen: Blob) => {
    const { d, historia: sola, propia } = mesa!, { cual } = estudio!, nueva = propia && d.foto === propia.url && d.estilo !== 'letras' ? propia : null;
    setEstudio(null); setAvance(0);
    try {
      const s = await subirDiseno(imagen, nueva?.archivo ?? null, setAvance);
      // una foto elegida que no se ve en este estilo tampoco se guarda
      const diseno = { ...d, foto: nueva ? s.foto : d.foto?.startsWith('blob:') ? null : d.foto };
      const m: MedioIG = { foto: s.final, alt: leido(d, MAX_ALT), diseno, ...(sola && { historia: true }) };
      setMedios((v) => (cual === null ? [...v, m] : v.map((x, i) => (i === cual ? m : x))));
      setVer(cual ?? medios.length);
      if (propia) URL.revokeObjectURL(propia.url);
      setMesa(null);
    } catch (e) { setError(`${e instanceof Error ? e.message : 'No se pudo subir.'} El diseño sigue ahí: ábrelo e inténtalo otra vez.`); } finally { setAvance(null); }
  };
  const mover = (d: number) => { setMedios((v) => { const s = [...v]; [s[n], s[n + d]] = [s[n + d], s[n]]; return s; }); setVer(n + d); };
  const quitar = () => { setMedios((v) => v.filter((_, i) => i !== n)); setVer(Math.max(0, n - 1)); };

  return (
    <div className="ig-tarjeta">
      <div className="ig-cuenta">{cuenta.retrato ? <img src={cuenta.retrato} alt="" referrerPolicy="no-referrer" /> : <img src="/img/w/logo-m.webp" alt="" className="logo" />}<b>{cuenta.usuario ?? 'Tu cuenta de Instagram'}</b></div>
      {actual ? (
        <div className={esVideoIG(actual) ? 'ig-medio video' : historia ? 'ig-medio historia' : 'ig-medio'}>
          {esVideoIG(actual) ? <video key={actual.video} src={actual.video} poster={actual.poster} controls playsInline preload="none" /> : <img src={actual.foto} alt={actual.alt || `Foto ${n + 1}`} />}
        </div>
      ) : (
        <div className="ig-medio ig-nuevo">
          <button type="button" disabled={ocupada || trabado} onClick={() => disenar(null)}>{mesa ? 'Seguir con el diseño' : 'Diseñar'}<small>Con los textos, fotos y colores de la iglesia</small></button>
          <button type="button" disabled={ocupada || trabado} onClick={() => entrada.current?.click()}>Subir fotos o un video<small>Tal como están</small></button>
        </div>
      )}
      {ocupada && <p className="ig-avance" role="status">{avance === null ? 'Abriendo…' : `${avance < 1 ? 'Subiendo' : 'Terminando'} ${Math.round(avance * 100)} %`}<i style={{ width: `${(avance ?? 0) * 100}%` }} /></p>}
      <input ref={entrada} type="file" hidden multiple aria-label="Fotos o video para Instagram" accept={medios.length ? 'image/*' : 'image/*,video/*'} onChange={(e) => { elegir([...(e.target.files ?? [])]); e.target.value = ''; }} />
      {actual && (
        <div className="ig-tira">
          {!esVideoIG(actual) && !historia && medios.map((m, i) => <button key={portada(m)} type="button" className="ig-mini" aria-pressed={i === n} aria-label={`Ver la foto ${i + 1}`} onClick={() => setVer(i)}><img src={portada(m)} alt="" /></button>)}
          {caben > 0 && <button type="button" className="ig-mini mas" disabled={ocupada || trabado} aria-label="Agregar más fotos" onClick={() => entrada.current?.click()}>+</button>}
          <div className="acciones chicas">
            {'diseno' in actual && actual.diseno && <button type="button" disabled={ocupada || trabado} onClick={() => disenar(n)}>Cambiar el diseño</button>}
            {caben > 0 && <button type="button" disabled={ocupada || trabado} onClick={() => { if (!mesa || mesa.historia) setMesa({ d: { ...disenoInicial(web.traidos, web.fotos), ...(mesa?.d) }, historia: false, propia: mesa?.propia ?? null }); setError(''); setEstudio({ cual: null }); }}>Diseñar otra</button>}
            {medios.length > 1 && <button type="button" disabled={!n || trabado} onClick={() => mover(-1)}>Antes</button>}
            {medios.length > 1 && <button type="button" disabled={n === medios.length - 1 || trabado} onClick={() => mover(1)}>Después</button>}
            <button type="button" disabled={ocupada || trabado} onClick={quitar}>Quitar {esVideoIG(actual) ? 'el video' : 'la foto'}</button>
          </div>
        </div>
      )}
      <p className="error" role="alert">{error}</p>
      {historia ? <p className="ig-aviso">En las historias Instagram no pone texto aparte. Se quita sola a las 24 horas.</p> : <div className="ig-texto">
        <label htmlFor={idTexto} className="oculto">Texto de la publicación</label>
        <textarea id={idTexto} rows={3} value={texto} disabled={trabado} placeholder="Escribe el texto. Puedes usar # y @" onChange={(e) => setTexto(e.target.value)} />
        {texto.length > MAX_TEXTO - 200 && <small>{texto.length} de {MAX_TEXTO} letras</small>}
      </div>}
      {actual && !esVideoIG(actual) && !historia && (
        <div className="campo"><label htmlFor={idAlt}>Qué se ve{medios.length > 1 && ` en la foto ${n + 1}`}</label>
          <input id={idAlt} value={actual.alt} maxLength={MAX_ALT} disabled={trabado} placeholder="Una joven canta en el culto" onChange={(e) => setMedios((v) => v.map((m, i) => (i === n ? { ...m, alt: e.target.value } : m)))} />
          <small>No se ve en la publicación. Instagram se lo lee a las personas ciegas.</small>
        </div>
      )}
      {foto && <Recortador foto={foto} razon={RAZON_FOTO} usar={usarFoto} cancelar={() => { foto.close(); setFoto(null); setCola([]); }} otra={() => entrada.current?.click()} />}
      {estudio && mesa && <Estudio mesa={mesa} setMesa={(f) => setMesa((v) => (typeof f === 'function' ? f(v!) : f))} traidos={web.traidos} fotos={web.fotos} logo={web.logo} hoy={web.hoy} acompanada={medios.length > (estudio.cual === null ? 0 : 1)} usar={usarDiseno} cerrar={() => { if (estudio.cual !== null) setMesa(null); setEstudio(null); }} />}
      {clip && <RecortadorVideo video={clip} razon={RAZON_VIDEO} tope={SEGUNDOS_VIDEO} nota="Sale como reel, con su sonido." usar={usarClip} cancelar={() => { URL.revokeObjectURL(clip.url); setClip(null); }} />}
    </div>
  );
}
