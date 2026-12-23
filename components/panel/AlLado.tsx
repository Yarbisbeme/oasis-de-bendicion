'use client';

import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode, type RefObject } from 'react';
import type { Tarjeta } from '@/contenido/asistente';
import { MAX_MENSAJE, recuerdo, trozosDe, type Mensaje } from '@/contenido/charla';
import { claseDe, enUnRenglon, MAX_ALREDEDOR, porCompletar, type Clase } from '@/contenido/retoques';
import { escribir } from './escribir';
import { Suave } from './Suave';
import './allado.css';

/* El asistente al lado de lo que se edita. Vive en el armazón del panel: la conversación sigue al cambiar de parte o de página.
   Cada texto con IA (Retoque) avisa cuando lo tocan, y lo que escribe la IA va siempre al último que se tocó. */

/** Lo que se puede hacer con un texto desde aquí. Lo da el propio texto, siempre al día. */
export type Manos = { campo: HTMLTextAreaElement | null; poner: (v: string) => void; deshacer: () => void; tarjeta?: () => Tarjeta };
/** Cómo está ese texto ahora. "puesto": lo que dice lo puso la IA y se puede deshacer. */
export type Datos = { nombre: string; clase: Clase; max: number; valor: string; trabado: boolean; puesto: boolean };
type Destino = Datos & { manos: RefObject<Manos> };
type Lado = {
  abrir: () => void;
  oir: (f: () => void) => () => void;
  destino: () => Destino | null;
  apuntar: (manos: RefObject<Manos>, datos: Datos) => void;
  alDia: (manos: RefObject<Manos>, datos: Datos) => void;
  soltar: (manos: RefObject<Manos>) => void;
};
export const ConLado = createContext<Lado | null>(null);

/** Al lado de la página cabe una cosa a la vez: el asistente o la vista previa. */
type Cual = 'asistente' | 'vista' | null;
const ConCual = createContext<{ cual: Cual; poner: (c: Cual) => void }>({ cual: null, poner: () => {} });
export const useAlLado = () => useContext(ConCual);

/** Lo que se lee en esa parte de la web, tal como está ahora mismo. */
export const alrededorDe = (campo: Element | null) => (campo?.closest<HTMLElement>('.escena') ?? document.getElementById('zona'))?.innerText.replace(/\s*\n\s*/g, '\n').trim().slice(0, MAX_ALREDEDOR) || undefined;

const EMPIEZA = {
  texto: ['Dame tres opciones', '¿Cómo lo mejoro?', 'Hazlo más cercano'],
  verso: ['Sugiere otros versículos', '¿Encaja este versículo aquí?'],
  nada: ['Ideas para publicar esta semana', 'Un mensaje para la próxima fecha especial'],
};
export const EN_CELULAR = '(max-width:759px)';

/** El texto elegido va aparte del estado de React: cambia con cada letra, y solo tiene que enterarse la conversación cuando está abierta.
    Con un setState en un efecto, al escribir muy rápido los cambios se amontonaban y React terminaba perdiendo letras. */
function crearLado(abrir: () => void): Lado {
  let destino: Destino | null = null;
  const oyen = new Set<() => void>(), pon = (d: Destino | null) => { destino = d; oyen.forEach((f) => f()); };
  return {
    abrir,
    oir: (f) => { oyen.add(f); return () => { oyen.delete(f); }; },
    destino: () => destino,
    apuntar: (manos, datos) => pon({ manos, ...datos }),
    alDia: (manos, datos) => { if (destino?.manos === manos) pon({ manos, ...datos }); },
    soltar: (manos) => { if (destino?.manos === manos) pon(null); },
  };
}
const NADIE = () => null;

export function AlLado({ children }: { children: ReactNode }) {
  const [cual, poner] = useState<Cual>(null), [lado] = useState(() => crearLado(() => poner('asistente')));
  const alLado = useMemo(() => ({ cual, poner }), [cual]);
  const [charla, setCharla] = useState<Mensaje[]>([]);
  return (
    <ConLado value={lado}><ConCual value={alLado}>
      {children}
      <Suave encima>{cual === 'asistente' && <Charla lado={lado} charla={charla} setCharla={setCharla} cerrar={() => poner(null)} />}</Suave>
    </ConCual></ConLado>
  );
}

/** Para abrirlo sin haber elegido un texto. En la barra del celular es un icono. */
export function AbrirAsistente({ icono = false }: { icono?: boolean }) {
  const { cual, poner } = useAlLado(), abierto = cual === 'asistente';
  if (icono) return <button type="button" className="icono" aria-label="Asistente" aria-expanded={abierto} onClick={() => poner(abierto ? null : 'asistente')}><svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 5h16v10H9l-4 3.5V15H3z" /></svg></button>;
  return <button type="button" className="texto" aria-expanded={abierto} onClick={() => poner(abierto ? null : 'asistente')}>Asistente</button>;
}

type PropsCharla = { lado: Lado; charla: Mensaje[]; setCharla: (f: (v: Mensaje[]) => Mensaje[]) => void; cerrar: () => void };

function Charla({ lado, charla, setCharla, cerrar }: PropsCharla) {
  const destino = useSyncExternalStore(lado.oir, lado.destino, NADIE);
  const [mensaje, setMensaje] = useState(''), [vivo, setVivo] = useState<string | null>(null), [error, setError] = useState('');
  const [copiado, setCopiado] = useState(''), [parte, setParte] = useState('');
  const caja = useRef<HTMLElement>(null), lista = useRef<HTMLDivElement>(null), entrada = useRef<HTMLTextAreaElement>(null), corte = useRef<AbortController>(null);
  const enInstagram = usePathname().startsWith('/panel/instagram');
  const manos = destino?.manos, pensando = vivo !== null, valor = destino?.valor;
  const clase = destino && claseDe(destino.clase, destino.valor);

  useEffect(() => {
    // en el celular el teclado taparía la conversación: sale al tocar el cuadro
    if (!matchMedia('(pointer:coarse)').matches) entrada.current?.focus({ preventScroll: true });
    return () => corte.current?.abort();
  }, []);

  // lo último siempre a la vista
  useEffect(() => { lista.current?.scrollTo({ top: lista.current.scrollHeight }); }, [charla, vivo, error]);

  // el texto al que va lo que escriba la IA se marca, y se sabe qué palabras tiene seleccionadas
  useEffect(() => {
    const t = manos?.current.campo;
    if (!t) return;
    t.dataset.destino = '';
    const ver = () => { const p = t.value.slice(t.selectionStart, t.selectionEnd); setParte(p.trim() && p !== t.value ? p.trim() : ''); };
    const mirar = () => { if (document.activeElement === t) ver(); };
    ver();
    document.addEventListener('selectionchange', mirar);
    return () => { delete t.dataset.destino; document.removeEventListener('selectionchange', mirar); setParte(''); };
  }, [manos]);

  // en el celular es una hoja que sube con el teclado, y se quita al tocar un texto de la página
  useEffect(() => {
    const vv = window.visualViewport;
    const medir = () => {
      if (!vv || !caja.current) return;
      caja.current.style.setProperty('--teclado', `${Math.max(0, innerHeight - vv.height - vv.offsetTop)}px`);
      caja.current.style.setProperty('--alto', `${vv.height}px`);
    };
    const fuera = (e: FocusEvent) => { if (matchMedia(EN_CELULAR).matches && (e.target as Element).matches('main :is(textarea,input,select)')) cerrar(); };
    medir();
    vv?.addEventListener('resize', medir); vv?.addEventListener('scroll', medir); document.addEventListener('focusin', fuera);
    return () => { vv?.removeEventListener('resize', medir); vv?.removeEventListener('scroll', medir); document.removeEventListener('focusin', fuera); };
  });

  const seleccion = parte && valor?.includes(parte) ? parte : '';
  const preguntar = async (hasta: Mensaje[]) => {
    const mio = new AbortController(), campo = manos?.current.campo ?? null, tarjeta = manos?.current.tarjeta?.(), alrededor = alrededorDe(campo);
    corte.current = mio;
    setError(''); setVivo(''); setCopiado('');
    const r = await escribir({
      charla: recuerdo(hasta), sitio: enInstagram ? 'Instagram' : 'la web',
      ...(destino && { campo: { nombre: destino.nombre, clase: destino.clase, max: destino.max, texto: destino.valor, ...(seleccion && { parte: seleccion }) } }),
      ...(alrededor && { alrededor }), ...(tarjeta && { tarjeta }),
    }, setVivo, mio.signal);
    setVivo(null);
    // lo que alcanzó a escribir antes de detenerla se queda
    if (r.ok) setCharla((v) => [...v, { de: 'ia', texto: r.texto }]);
    else if (!mio.signal.aborted) setError(r.error);
  };
  const enviar = (texto: string) => {
    const t = texto.trim();
    if (!t || pensando) return;
    // si el anterior se quedó sin respuesta, este lo sustituye
    const antes = charla.at(-1)?.de === 'yo' ? charla.slice(0, -1) : charla, todos: Mensaje[] = [...antes, { de: 'yo', texto: t }];
    setCharla(() => todos); setMensaje('');
    preguntar(todos);
  };
  const poner = (t: string) => {
    manos!.current.poner(t);
    if (matchMedia(EN_CELULAR).matches) manos!.current.campo?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const copiar = async (t: string) => { try { await navigator.clipboard.writeText(t); setCopiado(t); } catch { setError('No se pudo copiar: selecciona el texto y cópialo a mano.'); } };

  const pinta = (m: string, listo: boolean) => trozosDe(m).map((x, i) => {
    if (!x.usar) return <p key={i}>{x.texto}</p>;
    const queda = destino?.clase === 'instagram' ? x.texto : enUnRenglon(x.texto), sobra = destino ? queda.length - destino.max : 0, falta = porCompletar(x.texto);
    const puesto = !!destino?.puesto && valor === queda;
    return (
      <div key={i} className="l-usar">
        <p>{x.texto}</p>
        {falta && <small>Falta completar {falta}.</small>}
        {destino && clase !== 'verso' && sobra > 0 && <small>No cabe en «{destino.nombre}»: le sobran {sobra} letras.</small>}
        {listo && <div>
          {destino && clase !== 'verso' && sobra <= 0 && (puesto
            ? <button type="button" disabled={destino.trabado} onClick={() => manos!.current.deshacer()}>Deshacer</button>
            : <button type="button" disabled={destino.trabado || valor === queda} onClick={() => poner(x.texto)}>{valor === queda ? 'Ya está puesto' : `Poner en «${destino.nombre}»`}</button>)}
          <button type="button" onClick={() => copiar(x.texto)}>{copiado === x.texto ? 'Copiado' : 'Copiar'}</button>
        </div>}
      </div>
    );
  });

  const sinRespuesta = !pensando && charla.at(-1)?.de === 'yo';
  return (
    <aside ref={caja} className="lado" aria-label="Asistente" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); manos?.current.campo?.focus(); } }}>
      <header>
        <h2>Asistente</h2>
        {charla.length > 0 && <button type="button" onClick={() => { corte.current?.abort(); setCharla(() => []); setError(''); }} disabled={pensando}>Empezar de nuevo</button>}
        <button type="button" onClick={cerrar}>Cerrar</button>
      </header>
      <div ref={lista} className="l-charla" role="log" aria-busy={pensando} tabIndex={-1}>
        {!charla.length && <div className="l-empieza">
          <p>Pídele lo que necesites y sigue conversando hasta que quede bien.</p>
          {EMPIEZA[clase === 'verso' ? 'verso' : destino ? 'texto' : 'nada'].map((t) => <button key={t} type="button" onClick={() => enviar(t)}>{t}</button>)}
        </div>}
        {charla.map((m, i) => (m.de === 'yo' ? <p key={i} className="l-yo">{m.texto}</p> : <div key={i} className="l-ia">{pinta(m.texto, true)}</div>))}
        {pensando && <div className="l-ia">{vivo ? pinta(vivo, false) : <p className="l-espera">Escribiendo…</p>}</div>}
        <p className="error" role="alert">{error}</p>
        {sinRespuesta && <button type="button" className="texto" onClick={() => preguntar(charla)}>Reintentar</button>}
      </div>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); enviar(mensaje); }}>
        <p className="l-destino">{destino ? <>Para «{destino.nombre}»{seleccion && <>, en especial «{seleccion.length > 40 ? `${seleccion.slice(0, 40)}…` : seleccion}»</>}</> : 'Toca un texto de la página para trabajar en él.'}</p>
        <textarea ref={entrada} rows={2} maxLength={MAX_MENSAJE} aria-label="Mensaje para el asistente" placeholder="¿Qué necesitas?" value={mensaje} onChange={(e) => setMensaje(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); enviar(mensaje); } }} />
        <div className="acciones">
          {pensando ? <button type="button" className="boton" onClick={() => corte.current?.abort()}>Detener</button> : <button className="boton fuerte" disabled={!mensaje.trim()}>Enviar</button>}
          <small>No escribas datos personales de nadie: el servicio de IA puede guardar lo que recibe.</small>
        </div>
      </form>
    </aside>
  );
}
