'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { MAX_PEDIDO, type Tarjeta } from '@/contenido/asistente';
import { caben, claseDe, conVersion, enUnRenglon, MAX_VISTAS, ofrece, opcion, porCompletar, versionesDe, type Clase, type Retoque as Cual } from '@/contenido/retoques';
import { alrededorDe, ConLado, type Manos } from './AlLado';
import { escribir } from './escribir';
import './retoque.css';

/** Cómo se prueba una versión sin que se guarde sola. Lo da quien guarda; null: aquí no hay IA. */
export type Pruebas = { empezar: (volver: () => void) => void; terminar: () => void };
export const ConIA = createContext<Pruebas | null>(null);
/** Para los sitios que no guardan solos. */
export const SIN_GUARDAR: Pruebas = { empezar: () => {}, terminar: () => {} };

/** El campo en un momento: poner escribe encima de ese momento y volver lo deja como estaba, con sus colores. */
export type Foto = { poner: (v: string) => void; volver: () => void };
type Props = {
  campo: RefObject<HTMLTextAreaElement | null>;
  clase: Clase; nombre: string; max: number; valor: string;
  foto: () => Foto;
  tarjeta?: () => Tarjeta;
  trabado?: boolean;
  /** Si unas palabras del texto pueden ir en otro color: sale primero al seleccionarlas. */
  color?: { nombre: string; tiene?: string; cambiar: (parte?: string) => void };
};
type Punto = { x: number; y: number };
type Abierto = {
  etapa: 'barra' | 'menu' | 'pedir' | 'versiones';
  texto: string; desde: number; hasta: number; foto: Foto;
  /** Donde se hizo clic derecho. */
  punto?: Punto;
  cual?: Cual;
};

const AIRE = 10, EN_BARRA = 3;
const TOCA = '(pointer:coarse)';

export function Retoque(p: Props) {
  const pruebas = useContext(ConIA);
  return pruebas && <Dentro {...p} pruebas={pruebas} />;
}

function Dentro({ campo, clase, nombre, max, valor, foto, tarjeta, trabado, color, pruebas }: Props & { pruebas: Pruebas }) {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const [lista, setLista] = useState<string[]>([]), [vistas, setVistas] = useState<string[]>([]);
  const [probada, setProbada] = useState<number | null>(null);
  const [pensando, setPensando] = useState(false), [error, setError] = useState('');
  const [pedido, setPedido] = useState('');
  const [hecho, setHecho] = useState<{ texto: string; volver: () => void } | null>(null);
  const caja = useRef<HTMLDivElement>(null), corte = useRef<AbortController>(null);
  /** La prueba que está puesta en el campo, para poder quitarla pase lo que pase. */
  const prueba = useRef<(() => void) | null>(null);

  const quitarPrueba = () => { const volver = prueba.current; prueba.current = null; if (volver) { volver(); pruebas.terminar(); } };
  const cerrar = (enfocar = false) => {
    corte.current?.abort(); quitarPrueba();
    setAbierto(null); setLista([]); setVistas([]); setProbada(null); setError(''); setPensando(false); setPedido('');
    if (enfocar) campo.current?.focus();
  };
  // lo último, para los avisos del navegador
  const ahora = useRef({ valor, clase, foto, trabado, abierto, cerrar, quitarPrueba });
  useEffect(() => { ahora.current = { valor, clase, foto, trabado, abierto, cerrar, quitarPrueba }; });
  // si la parte se cierra a mitad de una prueba, el texto vuelve
  useEffect(() => () => { corte.current?.abort(); ahora.current.quitarPrueba(); }, []);

  const abrir = (etapa: Abierto['etapa'], punto?: Punto) => {
    const t = campo.current;
    if (!t || trabado) return;
    const hay = t.selectionStart !== t.selectionEnd && document.activeElement === t;
    setAbierto({ etapa, texto: valor, desde: hay ? t.selectionStart : 0, hasta: hay ? t.selectionEnd : valor.length, foto: foto(), punto });
  };

  // el asistente de al lado: sabe cuál fue el último texto que se tocó, cómo está y qué hacer con él
  const lado = useContext(ConLado);
  const poner = (v: string) => {
    // si había una versión en prueba, se parte del texto de antes
    const f = abierto?.foto ?? foto(), nuevo = clase === 'instagram' ? v : enUnRenglon(v);
    cerrar(); f.poner(nuevo);
    setHecho({ texto: nuevo, volver: f.volver });
  };
  const deshacer = () => { hecho?.volver(); setHecho(null); };
  const manos = useRef<Manos>({ campo: null, poner, deshacer, tarjeta });
  useEffect(() => { manos.current = { campo: campo.current, poner, deshacer, tarjeta }; });
  const datos = { nombre, clase, max, valor, trabado: !!trabado, puesto: hecho?.texto === valor }, datosYa = useRef(datos);
  useEffect(() => { datosYa.current = datos; });
  useEffect(() => { lado?.alDia(manos, datosYa.current); }, [lado, nombre, clase, max, valor, trabado, datos.puesto]);
  useEffect(() => {
    const t = campo.current;
    if (!t || !lado) return;
    const tocar = () => lado.apuntar(manos, datosYa.current);
    t.addEventListener('focus', tocar);
    return () => { t.removeEventListener('focus', tocar); lado.soltar(manos); };
  }, [campo, lado]);
  const abrirLado = () => { cerrar(); lado!.apuntar(manos, datosYa.current); lado!.abrir(); };

  const abrirYa = useRef(abrir);
  useEffect(() => { abrirYa.current = abrir; });

  useEffect(() => {
    const t = campo.current;
    if (!t) return;
    let espera: ReturnType<typeof setTimeout>;
    const elegido = () => t.selectionStart !== t.selectionEnd && !!t.value.slice(t.selectionStart, t.selectionEnd).trim();
    // al terminar de seleccionar, no mientras se arrastra. En el celular el teléfono pone ahí su propio menú
    const mirar = () => {
      clearTimeout(espera);
      if (matchMedia(TOCA).matches) return;
      espera = setTimeout(() => {
        const { abierto: a } = ahora.current;
        if (a && a.etapa !== 'barra') return;
        if (document.activeElement === t && elegido()) abrirYa.current('barra'); else if (a) setAbierto(null);
      }, 180);
    };
    const derecho = (e: MouseEvent) => {
      clearTimeout(espera);
      // sin nada elegido, con Mayús o con el dedo queda el menú de siempre: ahí están Pegar y el corrector
      if (!elegido() || e.shiftKey || (e as PointerEvent).pointerType === 'touch' || ahora.current.trabado) return;
      e.preventDefault();
      if (ahora.current.abierto?.etapa !== 'barra') ahora.current.cerrar();
      abrirYa.current('menu', { x: e.clientX, y: e.clientY });
    };
    const soltar = (e: PointerEvent) => { if (e.button === 0) mirar(); };
    const tecla = (e: KeyboardEvent) => { if (e.shiftKey || e.key === 'Shift' || e.ctrlKey || e.metaKey || ahora.current.abierto) mirar(); };
    t.addEventListener('contextmenu', derecho); t.addEventListener('keyup', tecla); t.addEventListener('blur', mirar);
    // se puede soltar fuera del campo
    const bajar = (e: PointerEvent) => { if (e.button === 0) addEventListener('pointerup', soltar, { once: true }); };
    t.addEventListener('pointerdown', bajar);
    return () => { clearTimeout(espera); t.removeEventListener('contextmenu', derecho); t.removeEventListener('keyup', tecla); t.removeEventListener('blur', mirar); t.removeEventListener('pointerdown', bajar); removeEventListener('pointerup', soltar); };
  }, [campo]);

  const etapa = abierto?.etapa;
  useEffect(() => {
    if (!etapa) return;
    const fuera = (e: PointerEvent) => {
      const t = e.target as Element;
      if (caja.current?.contains(t) || (t === campo.current && etapa === 'barra')) return;
      // las versiones no se pierden por tocar el fondo: solo si se va a hacer otra cosa
      if (etapa === 'versiones' && !t.closest('button,a,input,textarea,select,label')) return;
      ahora.current.cerrar();
    };
    const escapa = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); ahora.current.cerrar(true); } };
    document.addEventListener('pointerdown', fuera, true); document.addEventListener('keydown', escapa, true);
    // la barra no quita el foco del texto; lo demás se puede recorrer con el teclado
    if (etapa !== 'barra') caja.current?.querySelector<HTMLElement>(etapa === 'pedir' ? 'textarea' : 'button')?.focus({ preventScroll: true });
    return () => { document.removeEventListener('pointerdown', fuera, true); document.removeEventListener('keydown', escapa, true); };
  }, [etapa, campo]);

  // al lado del campo si cabe; si no, debajo o encima. En el celular va abajo, sobre el teclado (retoque.css)
  const punto = abierto?.punto;
  useLayoutEffect(() => {
    const e = caja.current, t = campo.current;
    if (!e || !t || !etapa) return;
    const poner = () => {
      const r = t.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight, vv = window.visualViewport;
      const entre = (v: number, tope: number) => Math.max(AIRE, Math.min(v, tope - AIRE));
      let x = r.left, y = r.top - h - AIRE;
      if (etapa === 'menu' && punto) { x = punto.x; y = punto.y; }
      else if (etapa !== 'barra') {
        if (innerWidth - r.right >= w + 2 * AIRE) { x = r.right + AIRE; y = r.top; }
        else if (innerHeight - r.bottom >= h + 2 * AIRE) y = r.bottom + AIRE;
      }
      e.style.left = `${entre(x, innerWidth - w)}px`; e.style.top = `${entre(y, innerHeight - h)}px`;
      e.style.setProperty('--teclado', `${vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0}px`);
    };
    poner();
    const o = new ResizeObserver(poner);
    o.observe(e);
    addEventListener('scroll', poner, true); addEventListener('resize', poner); window.visualViewport?.addEventListener('resize', poner);
    return () => { o.disconnect(); removeEventListener('scroll', poner, true); removeEventListener('resize', poner); window.visualViewport?.removeEventListener('resize', poner); };
  }, [etapa, punto, campo]);

  const pedir = async (cual: Cual, a: Abierto) => {
    corte.current?.abort(); quitarPrueba();
    const mio = new AbortController(), antes = [...vistas, ...lista].slice(-MAX_VISTAS), renglones = clase === 'instagram';
    corte.current = mio;
    setAbierto({ ...a, etapa: 'versiones', cual }); setVistas(antes); setLista([]); setProbada(null); setError(''); setPensando(true);
    // lo que se lee al lado, tal como está ahora mismo
    const alrededor = clase === 'instagram' ? undefined : alrededorDe(campo.current);
    const r = await escribir({
      retoque: cual, clase, campo: nombre, texto: a.texto, desde: a.desde, hasta: a.hasta, caben: Math.max(0, caben(cual, a.texto, a.desde, a.hasta, max)),
      ...(cual === 'otra' && { pedido }), ...(alrededor && { alrededor }), ...(antes.length && { vistas: antes }), ...(tarjeta && { tarjeta: tarjeta() }),
    }, (t) => { if (!mio.signal.aborted) setLista(versionesDe(t, renglones)); }, mio.signal);
    if (mio.signal.aborted) return;
    setPensando(false);
    if (!r.ok) { setLista([]); return setError(r.error); }
    // la última de una respuesta cortada está a medias
    const todas = versionesDe(r.texto, renglones), enteras = r.cortada ? todas.slice(0, -1) : todas;
    setLista(enteras);
    if (!enteras.length) setError('La respuesta llegó a medias. Inténtalo otra vez.');
  };
  const elegir = (cual: Cual) => { if (cual === 'otra') setAbierto({ ...abierto!, etapa: 'pedir', cual }); else pedir(cual, abierto!); };
  const probar = (i: number) => {
    if (!prueba.current) { prueba.current = abierto!.foto.volver; pruebas.empezar(() => ahora.current.cerrar()); }
    abierto!.foto.poner(conVersion(abierto!.cual!, abierto!.texto, abierto!.desde, abierto!.hasta, lista[i]));
    setProbada(i);
  };
  const usar = () => {
    const { foto: f, cual, texto, desde, hasta } = abierto!, nuevo = conVersion(cual!, texto, desde, hasta, lista[probada!]);
    prueba.current = null; pruebas.terminar();
    setHecho({ texto: nuevo, volver: f.volver });
    cerrar(true);
  };
  /** Las palabras elegidas, para ponerlas en color. */
  const elegidas = color && abierto && (abierto.desde > 0 || abierto.hasta < abierto.texto.length || punto || etapa === 'barra') ? abierto.texto.slice(abierto.desde, abierto.hasta).trim() : '';
  const pintar = () => { const yaEsta = elegidas === color!.tiene; cerrar(true); color!.cambiar(yaEsta ? undefined : elegidas); };
  const cortarOCopiar = (que: 'cut' | 'copy') => {
    const { desde, hasta } = abierto!, t = campo.current!;
    cerrar(true);
    t.setSelectionRange(desde, hasta);
    // la orden del navegador: así Ctrl+Z la deshace
    document.execCommand(que);
  };

  const cual = abierto?.cual, op = cual && opcion(cual), opciones = abierto ? ofrece(clase, abierto.texto) : [];
  const espacio = abierto && cual ? caben(cual, abierto.texto, abierto.desde, abierto.hasta, max) : 0;
  const enParte = !!abierto && abierto.hasta - abierto.desde < abierto.texto.length;
  return (
    <>
      <button type="button" disabled={trabado} onPointerDown={(e) => e.preventDefault()} onClick={() => abrir('menu')}>Usar IA</button>
      {hecho?.texto === valor && !abierto && <button type="button" disabled={trabado} onPointerDown={(e) => e.preventDefault()} onClick={() => { deshacer(); campo.current?.focus(); }}>Deshacer</button>}
      {abierto && createPortal(
        <div ref={caja} className={`retoque r-${etapa}`} role={etapa === 'barra' ? 'group' : 'dialog'} aria-label={etapa === 'versiones' ? op!.nombre : 'Opciones de la IA'}>
          {(etapa === 'barra' || etapa === 'menu') && (
            <>
              {elegidas && <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={pintar}>{elegidas === color!.tiene ? 'Quitar el' : 'Poner en'} {color!.nombre}</button>}
              {etapa === 'menu' && claseDe(clase, abierto.texto) === 'verso' && <p>Es un versículo: la IA no lo cambia.</p>}
              {(etapa === 'barra' ? opciones.slice(0, EN_BARRA) : opciones).map((o) => <button key={o} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => elegir(o)}>{opcion(o).nombre}{o === 'otra' && '…'}</button>)}
              {etapa === 'barra' && <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => setAbierto({ ...abierto, etapa: 'menu' })}>Más</button>}
              {etapa === 'menu' && lado && <button type="button" onClick={abrirLado}>Abrir en el asistente</button>}
              {etapa === 'menu' && punto && <><hr /><button type="button" onClick={() => cortarOCopiar('cut')}>Cortar</button><button type="button" onClick={() => cortarOCopiar('copy')}>Copiar</button></>}
            </>
          )}
          {etapa === 'pedir' && (
            // dentro puede haber otro formulario (Agregar frase): este envío no le llega
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); e.stopPropagation(); if (pedido.trim()) pedir('otra', abierto); }}>
              <label htmlFor="retoque-pedido">¿Qué necesitas?</label>
              <textarea id="retoque-pedido" rows={3} maxLength={MAX_PEDIDO} placeholder="Que mencione el ayuno de enero" value={pedido} onChange={(e) => setPedido(e.target.value)} />
              <small>No escribas datos personales de nadie: el servicio de IA puede guardar lo que recibe.</small>
              <div className="acciones"><button className="boton fuerte" disabled={!pedido.trim()}>Escribir</button><button type="button" className="texto" onClick={() => cerrar(true)}>Cancelar</button></div>
            </form>
          )}
          {etapa === 'versiones' && op && (
            <>
              <b>{op.nombre}{enParte && op.va === 'cambia' && <small>Solo lo que seleccionaste</small>}</b>
              <div className="r-lista" role="status" aria-busy={pensando}>
                {lista.map((v, i) => {
                  const sobra = op.va === 'mira' ? 0 : v.length - espacio, falta = porCompletar(v);
                  if (op.va === 'mira') return <p key={i}>{v}</p>;
                  return (
                    <button key={i} type="button" aria-pressed={i === probada} disabled={pensando || sobra > 0} onClick={() => probar(i)}>
                      {v}{!pensando && sobra > 0 && <small>No cabe: le sobran {sobra} letras.</small>}{!pensando && falta && <small>Falta completar {falta}.</small>}
                    </button>
                  );
                })}
                {pensando && !lista.length && <p className="r-espera">Escribiendo…</p>}
              </div>
              <p className="error" role="alert">{error}</p>
              {!pensando && lista.length > 0 && <small>{op.va === 'mira' ? 'Búscalos en tu Biblia antes de usarlos: la IA puede equivocarse.' : probada === null ? 'Toca una para verla puesta. No se guarda hasta que la uses.' : 'Así quedaría. Revísala antes de usarla.'}</small>}
              <div className="acciones">
                {op.va !== 'mira' && <button type="button" className="boton fuerte" disabled={probada === null} onClick={usar}>Usar</button>}
                <button type="button" className="texto" disabled={pensando} onClick={() => pedir(cual!, abierto)}>{error ? 'Reintentar' : op.una ? 'Otra vez' : 'Otras tres'}</button>
                <button type="button" className="texto" onClick={() => cerrar(true)}>{op.va === 'mira' ? 'Cerrar' : 'Cancelar'}</button>
              </div>
            </>
          )}
        </div>,
        document.querySelector('.panel-app') ?? document.body,
      )}
    </>
  );
}
