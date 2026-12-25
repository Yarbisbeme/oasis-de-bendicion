'use client';

import type Konva from 'konva';
import { useDeferredValue, useEffect, useId, useLayoutEffect, useRef, useState, useTransition } from 'react';
import { flushSync } from 'react-dom';
import { borrarPlantilla, guardarPlantilla } from '@/app/(panel)/panel/(dentro)/instagram/plantillas';
import { MAX_ZOOM, type Traido } from '@/contenido/diseno';
import { ALTO_BASE, ANCHO, aplicar, colocar, colorDeLetras, DE_LA_IGLESIA, devolver, esFondo, FORMATOS, formatoDe, fotosDe, HOJA_ENTERA, llenar, logoPara, SOLA, tituloDe, MAX_CAPAS, MAX_FOTOS_HOJA, MAX_NOMBRE, nombreCapa, type Capa, type CapaFoto, type CapaTexto, type Formato, type Guardada, type Hoja } from '@/contenido/plantillas';
import { completa } from './foto';
import type { Web } from './Instagram';
import { imagenDe, Lienzo, listaPara, medidaDe, useImagen } from './Lienzo';
import { Miniatura } from './Miniatura';
import { PanelElemento, PanelFondo, PanelFoto, PanelTexto, Rango } from './PanelesDiseno';
import { abrirFoto, abrirImagen, conFotosFijas, prepararOriginal, urlLocal } from './subir';
import './editor.css';

/* El editor de Instagram: la hoja en grande y sus herramientas, al lado o debajo en el celular.
   Se toca para elegir, se arrastra para mover y con las asas cambia el tamaño. Escribir es en un campo de verdad,
   que en el celular abre el teclado normal. Nada se sube aquí: lo que sale es la imagen y el diseño para volver a abrirlo. */

const PARTES = [['plantillas', 'Plantillas'], ['foto', 'Foto'], ['texto', 'Texto'], ['fondo', 'Fondo'], ['capas', 'Elementos'], ['guardar', 'Guardar']] as const;
type Parte = (typeof PARTES)[number][0];
export type Resultado = { imagen: Blob; hoja: Hoja; formato: Formato; /** Las fotos que faltan por editar. */ resto: File[] };
type Props = {
  inicial: Hoja; web: Web; admin: boolean;
  /** El tamaño con que se abrió y el otro de Instagram, si también cabe algo allí. */
  propio: Formato; otro: Formato | null;
  /** Fotos ya elegidas: se editan una por una. */
  archivos: File[]; /** Cuántas más caben, contando esta. */ caben: number;
  /** Se abrió una que ya estaba: cerrar pierde lo cambiado. */
  cambiando: boolean;
  usar: (r: Resultado) => void; conVideo: (archivo: File) => void; cerrar: (h: Hoja) => void;
};

/** Deshacer y rehacer. Lo que se escribe seguido en la misma capa, o un arrastre entero, cuenta como un solo paso. */
type Paso = { grupo?: string; cierra?: string };
function useHistorial(inicial: Hoja) {
  const [h, setH] = useState({ pasado: [] as Hoja[], hoy: inicial, futuro: [] as Hoja[], grupo: '' });
  const poner = (p: Hoja | ((v: Hoja) => Hoja), { grupo = '', cierra }: Paso = {}) => setH((v) => {
    const nuevo = typeof p === 'function' ? p(v.hoy) : p;
    if (nuevo === v.hoy) return v;
    const junto = (grupo && grupo === v.grupo) || (cierra && cierra === v.grupo);
    return { pasado: junto ? v.pasado : [...v.pasado, v.hoy].slice(-60), hoy: nuevo, futuro: [], grupo: cierra ? '' : grupo };
  });
  return {
    p: h.hoy, poner,
    deshacer: h.pasado.length ? () => setH((v) => ({ pasado: v.pasado.slice(0, -1), hoy: v.pasado.at(-1)!, futuro: [v.hoy, ...v.futuro], grupo: '' })) : null,
    rehacer: h.futuro.length ? () => setH((v) => ({ pasado: [...v.pasado, v.hoy], hoy: v.futuro[0], futuro: v.futuro.slice(1), grupo: '' })) : null,
  };
}

/** El ancho con que la hoja cabe en su lugar. */
function useMedida(lugar: React.RefObject<HTMLElement | null>, formato: Formato) {
  const [ancho, setAncho] = useState(0);
  useLayoutEffect(() => {
    const e = lugar.current;
    if (!e) return;
    const medir = () => {
      const s = getComputedStyle(e), w = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), h = e.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
      setAncho(Math.max(0, Math.floor(Math.min(w, (h * ANCHO) / formatoDe(formato).alto))));
    };
    medir();
    const o = new ResizeObserver(medir);
    o.observe(e);
    return () => o.disconnect();
  }, [lugar, formato]);
  return ancho;
}

let n = 0;
const nuevoId = (tipo: string) => `${tipo}-${Date.now().toString(36)}${n++}`;

export default function EditorDiseno({ inicial, web, admin, propio, otro, archivos, caben, cambiando, usar, conVideo, cerrar }: Props) {
  const { p, poner, deshacer, rehacer } = useHistorial(inicial);
  const [formato, setFormato] = useState<Formato>(propio);
  // con qué se llenan las plantillas: algo de la web
  const [cual, setCual] = useState<Traido | null>(web.traidos.find((t) => t.pone.titulo.replace(/\s+/g, ' ') === tituloDe(inicial)) ?? web.traidos.find((t) => t.grupo === 'Actividades') ?? web.traidos[0] ?? null);
  const [sel, setSel] = useState<string | null>(null), [parte, setParte] = useState<Parte>(fotosDe(inicial).length ? 'plantillas' : 'foto');
  // mientras sale la imagen no se dibujan las asas
  const [sacando, setSacando] = useState(false), [propias, setPropias] = useState<string[]>([]), [resto, setResto] = useState<File[]>([]);
  // sumar: la foto que se toque se agrega en vez de cambiar la que hay. dentro: la que se acomoda en su marco
  const [sumar, setSumar] = useState(false), [suelta, setSuelta] = useState<Record<string, boolean>>({});
  const [error, setError] = useState(''), [aviso, setAviso] = useState<React.ReactNode>(''), [ocupado, setOcupado] = useState<string | null>(null);
  // el botón que se tocó gira mientras trabaja: el mensaje de abajo puede quedar lejos del dedo
  const [pulsado, setPulsado] = useState(''), gira = (b: string) => !!ocupado && pulsado === b;
  const dialogo = useRef<HTMLDialogElement>(null), lugar = useRef<HTMLDivElement>(null), escrito = useRef<HTMLTextAreaElement>(null), entrada = useRef<HTMLInputElement>(null), entradaImagen = useRef<HTMLInputElement>(null);
  const escenario = useRef<Konva.Stage | null>(null);
  const ancho = useMedida(lugar, formato);

  useEffect(() => {
    dialogo.current?.showModal(); dialogo.current?.focus();
    if (archivos.length) elegirFotos(archivos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const capa = p.capas.find((c) => c.id === sel) ?? null;
  const texto = capa?.tipo === 'texto' ? capa : null;
  const marcos = p.capas.filter((c): c is CapaFoto => c.tipo === 'foto'), marco = capa?.tipo === 'foto' ? capa : marcos.find((c) => !c.imagen && !esFondo(c)) ?? marcos.find((c) => !c.imagen) ?? null;
  const sola = !fotosDe(p).length && p.capas.length === 1 && marcos.length === 1 && !marcos[0].imagen;

  const cambia = (id: string, cambio: Partial<Capa>, final = true, grupo = '') =>
    poner((v) => ({ ...v, capas: v.capas.map((c) => (c.id === id ? ({ ...c, ...cambio } as Capa) : c)) }), grupo ? { grupo } : final ? { cierra: `mover-${id}` } : { grupo: `mover-${id}` });
  const elegir = (id: string | null) => {
    setSel(id);
    const c = p.capas.find((x) => x.id === id);
    if (c?.tipo === 'texto') setParte('texto'); else if (c?.tipo === 'foto') setParte('foto'); else if (c) setParte('capas');
  };
  const escribir = (id: string) => { setSel(id); setParte('texto'); requestAnimationFrame(() => escrito.current?.focus()); };

  /** Una foto que cubre la hoja se acomoda por dentro; una más pequeña se mueve entera, salvo que se elija otra cosa. */
  const dentro = (c: CapaFoto) => suelta[c.id] ?? colocar(c, formato).w >= ANCHO - 20;
  function agregar(c: Capa, detras = false) {
    if (p.capas.length >= MAX_CAPAS) return setError(`Caben ${MAX_CAPAS} elementos como máximo.`);
    // una foto nueva va encima de las demás fotos, pero sin tapar los textos
    const en = detras ? p.capas.findLastIndex((x) => x.tipo === 'foto' || x.tipo === 'velo') + 1 : p.capas.length;
    poner((v) => ({ ...v, capas: [...v.capas.slice(0, en), c, ...v.capas.slice(en)] }));
    if (c.tipo === 'texto') escribir(c.id); else { setSel(c.id); setParte(c.tipo === 'foto' ? 'foto' : 'capas'); }
  }
  const enMedio = (w: number, h: number) => ({ x: (ANCHO - w) / 2, y: (ALTO_BASE - h) / 2, w, h, ancla: 'sigue' as const });
  const agregarTexto = () => agregar({ id: nuevoId('texto'), tipo: 'texto', texto: 'Escribe aquí', ...enMedio(928, 220), tam: 96, letra: 'titulo', peso: 700, linea: 1, espacio: -0.03, color: 'texto', alinear: 'left', vertical: 'top', ajustar: true });
  const NUEVOS: [string, () => void][] = [
    ['Texto', agregarTexto],
    ['Rectángulo', () => agregar({ id: nuevoId('forma'), tipo: 'forma', color: 'acento', ...enMedio(480, 300) })],
    ['Círculo', () => agregar({ id: nuevoId('forma'), tipo: 'forma', circulo: true, color: 'acento', ...enMedio(380, 380) })],
    ['Línea', () => agregar({ id: nuevoId('forma'), tipo: 'forma', color: 'acento', ...enMedio(560, 8) })],
  ];
  /** Encima de todo, con la forma de la imagen. */
  const cabe = ({ ancho, alto }: { ancho: number; alto: number }, largo: number) => { const k = largo / Math.max(ancho, alto); return enMedio(ancho * k, alto * k); };
  const ponerLogo = async () => {
    const { src } = logoPara({}, colorDeLetras(p), web.logos);
    agregar({ id: nuevoId('logo'), tipo: 'logo', ...cabe(await medidaDe(src).catch(() => ({ ancho: 1, alto: 1 })), 340) });
  };
  async function elegirImagen(archivo?: File) {
    if (!archivo) return;
    if (marcos.length >= MAX_FOTOS_HOJA) return setError(`Caben ${MAX_FOTOS_HOJA} fotos e imágenes por diseño.`);
    setError(''); setPulsado('imagen'); setOcupado('Abriendo la imagen…');
    try { const i = await abrirImagen(archivo); agregar({ id: nuevoId('imagen'), tipo: 'foto', imagen: true, src: i.url, fx: 0.5, fy: 0.5, zoom: 1, ...cabe(i, 480) }); } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }
  /** Una foto detrás de todo. Empieza borrosa y con la misma del diseño. */
  const borrosa = (si: boolean) => poner((v) => {
    const { relleno: _, ...h } = v, src = fotosDe(v)[0]?.src ?? web.fotos[0]?.grande ?? null;
    return si ? { ...h, capas: [{ ...HOJA_ENTERA, id: nuevoId('fondo'), tipo: 'foto', src, fx: 0.5, fy: 0.5, zoom: 1, desenfoque: 0.5, tinte: 0.35 }, ...v.capas] } : { ...v, capas: v.capas.filter((c) => !esFondo(c)) };
  });
  const recortar = (c: CapaFoto) => { setSel(c.id); setSuelta((v) => ({ ...v, [c.id]: !dentro(c) })); };
  /** Que ocupe toda la hoja; "atras", además detrás de lo demás. */
  const llenarHoja = (c: CapaFoto, atras: boolean) => {
    const entera = { ...c, ...HOJA_ENTERA, zoom: 1, radio: undefined, borde: undefined };
    setSuelta((v) => ({ ...v, [c.id]: true }));
    poner((v) => ({ ...v, capas: atras ? [entera, ...v.capas.filter((x) => x.id !== c.id)] : v.capas.map((x) => (x.id === c.id ? entera : x)) }));
  };
  function ponerFoto(src: string) {
    setError('');
    // la borrosa de atrás, si era la misma foto, cambia con ella
    if (marco && !sumar) return poner((v) => ({ ...v, capas: v.capas.map((c) => (c.id === marco.id ? { ...c, src, fx: 0.5, fy: 0.25, zoom: 1 } as CapaFoto : c.tipo === 'foto' && esFondo(c) && c.src === marco.src ? { ...c, src } : c)) }));
    if (marcos.length >= MAX_FOTOS_HOJA) return setError(`Caben ${MAX_FOTOS_HOJA} fotos por diseño.`);
    setSumar(false);
    agregar({ id: nuevoId('foto'), tipo: 'foto', src, fx: 0.5, fy: 0.25, zoom: 1, ...(marcos.length ? enMedio(460, 575) : { x: 0, y: 0, w: ANCHO, h: ALTO_BASE, ancla: 'escala' as const }) }, true);
  }
  async function elegirFotos(lista: File[]) {
    if (!lista.length) return;
    const video = lista.find((a) => a.type.startsWith('video/'));
    if (video && propio === 'historia' && lista.length === 1) return conVideo(video);
    if (video) return setError(propio === 'historia' ? 'La historia lleva una sola foto o un video.' : 'Los videos van en Reel o en Historia.');
    const [archivo, ...mas] = lista.slice(0, caben);
    setResto(mas); setError(''); setPulsado('subir'); setOcupado('Abriendo la foto…');
    try {
      const abierta = await abrirFoto(archivo), url = urlLocal(await prepararOriginal(abierta).finally(() => abierta.close()));
      setPropias((v) => [url, ...v]);
      ponerFoto(url);
      if (lista.length > caben) setError(`Solo caben ${caben} más. Se tomaron las primeras.`);
    } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }
  const ponerPlantilla = (t: Hoja) => { setSel(null); poner((v) => aplicar(v, t, cual, web.hoy, cual?.foto ?? web.fotos[0]?.grande ?? null)); };
  /** Trae algo de la web. Si el diseño no tiene dónde ponerlo, usa la plantilla que mejor le queda. */
  const traer = (t: Traido) => {
    setCual(t);
    poner((v) => {
      const suelta = { ...v, capas: v.capas.map((c) => (c.tipo === 'texto' ? { ...c, mano: false } : c)) };
      if (v.capas.some((c) => c.tipo === 'texto' && c.campo === 'titulo')) return llenar(suelta, t, web.hoy);
      return aplicar(v, DE_LA_IGLESIA.find((x) => x.id === t.pone.estilo)!, t, web.hoy, t.foto ?? web.fotos[0]?.grande ?? null);
    });
  };
  const mover = (paso: -1 | 1) => poner((v) => {
    const i = v.capas.findIndex((c) => c.id === sel), j = i + paso;
    if (i < 0 || j < 0 || j >= v.capas.length) return v;
    const capas = [...v.capas];
    [capas[i], capas[j]] = [capas[j], capas[i]];
    return { ...v, capas };
  });
  const duplicar = () => {
    if (!capa) return;
    const { x, y, w, h } = colocar(capa, formato), id = nuevoId(capa.tipo), copia = { ...capa, id, por: undefined, fija: undefined, ...(capa.tipo === 'texto' && { campo: undefined, mano: undefined }) } as Capa;
    if (capa.tipo === 'foto' && marcos.length >= MAX_FOTOS_HOJA) return setError(`Caben ${MAX_FOTOS_HOJA} fotos por diseño.`);
    if (p.capas.length >= MAX_CAPAS) return setError(`Caben ${MAX_CAPAS} elementos como máximo.`);
    const nueva = { ...copia, ...devolver(copia, x + 36, y + 36, w, h, formato) } as Capa;
    poner((v) => { const i = v.capas.findIndex((c) => c.id === capa.id) + 1; return { ...v, capas: [...v.capas.slice(0, i), nueva, ...v.capas.slice(i)] }; });
    setSel(id);
  };
  const centrar = (eje: 'x' | 'y') => {
    if (!capa) return;
    const { x, y, w, h } = colocar(capa, formato), alto = formatoDe(formato).alto;
    cambia(capa.id, { ...devolver(capa, eje === 'x' ? (ANCHO - w) / 2 : x, eje === 'y' ? (alto - h) / 2 : y, w, h, formato), giro: undefined });
  };
  const quitar = () => { if (p.capas.length > 1) { poner((v) => ({ ...v, capas: v.capas.filter((c) => c.id !== sel) })); setSel(null); } };

  /** Con el teclado: flechas para mover, Suprimir para quitar y Ctrl+Z para deshacer. */
  const teclas = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('input,textarea,select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? rehacer?.() : deshacer?.(); }
    if (!capa) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); return duplicar(); }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return quitar(); }
    const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!f) return;
    e.preventDefault();
    const en = (n: number) => Math.min(1, Math.max(0, n)), paso = e.shiftKey ? 20 : 4;
    if (capa.fija) return;
    if (capa.tipo === 'foto' && dentro(capa)) return cambia(capa.id, { fx: en(capa.fx - f[0] * 0.02), fy: en(capa.fy - f[1] * 0.02) }, true, `teclas-${capa.id}`);
    const { x, y, w, h } = colocar(capa, formato);
    cambia(capa.id, devolver(capa, x + f[0] * paso, y + f[1] * paso, w, h, formato), true, `teclas-${capa.id}`);
  };
  const salir = () => { if (!cambiando || !deshacer || confirm('¿Cerrar sin guardar los cambios?')) cerrar(p); };

  /* ---------- sacar la imagen ---------- */

  const [borrando, empezar] = useTransition(), lento = useDeferredValue(p);
  const [tipo, setTipo] = useState<'jpg' | 'png'>('jpg'), [nombre, setNombre] = useState(''), [nombrando, setNombrando] = useState(false);
  const idNombre = useId(), f = formatoDe(formato);
  const archivoDe = () => `${tituloDe(p).normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 40) || 'diseno'}-${formato}.${tipo}`;
  const hacer = async (que: string, tarea: () => Promise<void>, boton = '') => {
    setError(''); setAviso(''); setPulsado(boton); setOcupado(que);
    try { await tarea(); } catch (e) { setError(e instanceof Error && e.message ? e.message : 'No se pudo. Inténtalo otra vez.'); }
    setOcupado(null);
  };
  const imagen = async (como: 'jpg' | 'png' = tipo) => {
    flushSync(() => { setSel(null); setSacando(true); });
    try { await listaPara(p, web.logos); return await imagenDe(escenario.current!, formato, como); } finally { setSacando(false); }
  };
  // a Instagram solo van sus dos tamaños, y al otro solo si todavía cabe
  const deInstagram = formato === propio || formato === otro;
  const terminar = () => hacer('Preparando la imagen…', async () => usar({ imagen: await imagen('jpg'), hoja: p, formato, resto: formato === propio ? resto : [] }), 'usar');

  const descargar = () => hacer('Preparando la imagen…', async () => {
    const url = URL.createObjectURL(await imagen()), a = document.createElement('a');
    a.href = url; a.download = archivoDe(); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    setAviso('Lista. Búscala en tus descargas.');
  }, 'descargar');
  const compartir = () => hacer('Preparando la imagen…', async () => {
    const blob = await imagen(), archivo = new File([blob], archivoDe(), { type: blob.type });
    if (!navigator.canShare?.({ files: [archivo] })) throw new Error('Este navegador no deja compartir archivos. Usa Descargar.');
    await navigator.share({ files: [archivo] }).catch((e) => { if ((e as Error).name !== 'AbortError') throw e; });
  }, 'compartir');
  const guardarComo = () => hacer('Guardando…', async () => {
    const r = await guardarPlantilla({ ...(await conFotosFijas(p)), nombre: nombre.trim() });
    if (!r.ok) throw new Error(r.error);
    setNombrando(false);
    setAviso(`Guardada como «${nombre.trim()}». Ya la ve todo el equipo.`);
  }, 'plantilla');
  const [borrada, setBorrada] = useState<number | null>(null);
  const borrar = (g: Guardada) => {
    if (!confirm(`¿Borrar la plantilla «${g.nombre}»? No se puede deshacer.`)) return;
    setError(''); setBorrada(g.id);
    empezar(async () => { const r = await borrarPlantilla(g.id); if (!r.ok) setError(r.error); });
  };
  // las de este diseño que no son de la web: las subidas ahora y las que ya traía
  const lista = [...[...new Set([...propias, ...fotosDe(p).map((c) => c.src)])].filter((u) => !web.fotos.some((f) => f.grande === u)).map((u) => ({ grande: u, chica: u, alt: 'Tu foto' })), ...web.fotos];
  const grupos = [...new Set(web.traidos.map((t) => t.grupo))];
  // el acercamiento con que la foto se ve entera
  const img = useImagen(marco?.src ?? null), caja = marco && colocar(marco, formato), entera = img && caja ? completa({ ancho: img.naturalWidth, alto: img.naturalHeight }, caja.w / caja.h) : 1;
  const muestra = (t: Hoja, id: string, nom: string, extra?: React.ReactNode) => (
    <li key={id} className="ds-mini">
      <button type="button" id={`plantilla-${id}`} aria-label={`Usar la plantilla «${nom}»`} onClick={() => ponerPlantilla(t)}><Miniatura p={aplicar(lento, t, cual, web.hoy, cual?.foto ?? web.fotos[0]?.chica ?? null)} formato={propio} ancho={150} logos={web.logos} /></button>
      <span className="ds-nombre">{nom}{extra}</span>
    </li>
  );
  const cubre = p.capas.find((c): c is CapaFoto => { if (c.tipo !== 'foto' || !c.src || c.imagen || esFondo(c) || (c.opacidad ?? 1) < 1 || c.zoom < 0.98) return false; const m = colocar(c, formato); return m.w >= ANCHO - 20 && m.h >= f.alto - 20; }), tapado = !!cubre;
  /** Achica el marco y deja ver lo que hay detrás. */
  const dejarVer = () => { if (cubre) cambia(cubre.id, { x: 76, y: 76, w: ANCHO - 152, h: ALTO_BASE * 0.62, ancla: 'escala', por: undefined, radio: cubre.radio ?? 0.06 }); };
  const elegirArchivos = () => entrada.current?.click(), subirDice = propio === 'historia' ? 'Subir foto o video' : caben > 1 ? 'Subir fotos' : 'Subir foto';

  return (
    <dialog ref={dialogo} tabIndex={-1} className="ds-editor" aria-label={propio === 'historia' ? 'Editar la historia' : 'Editar la publicación'} onKeyDown={teclas} onCancel={(e) => { e.preventDefault(); if (e.target === e.currentTarget) salir(); }}>
      <header className="ds-arriba">
        <button type="button" id="editor-cerrar" className="texto" onClick={salir}>Cerrar</button>
        <div className="ds-deshacer">
          <button type="button" aria-label="Deshacer" disabled={!deshacer} onClick={() => deshacer?.()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg></button>
          <button type="button" aria-label="Rehacer" disabled={!rehacer} onClick={() => rehacer?.()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg></button>
          <label className="oculto" htmlFor="editor-tamano">Tamaño</label>
          <select id="editor-tamano" value={formato} onChange={(e) => setFormato(e.target.value as Formato)}>{FORMATOS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
        </div>
        {deInstagram
          ? <button type="button" id="editor-usar" className="boton fuerte" disabled={!!ocupado || sola} aria-busy={gira('usar')} onClick={terminar}>{resto.length && formato === propio ? 'Siguiente foto' : 'Usar'}</button>
          : <button type="button" id="editor-descargar" className="boton fuerte" disabled={!!ocupado || sola} aria-busy={gira('descargar')} onClick={descargar}>Descargar</button>}
      </header>

      <div ref={lugar} className="ds-mesa">
        {ancho > 0 && (
          <div className="ds-papel" style={{ width: ancho }}>
            <Lienzo p={p} formato={formato} ancho={ancho} logos={web.logos} escenario={escenario} editar={sacando ? undefined : { sel, elegir, cambia, escribir, dentro, recortar }} />
            {sola && <button type="button" id="editor-subir" className="ds-subir" disabled={!!ocupado} aria-busy={gira('subir')} onClick={elegirArchivos}>{subirDice}<small>O elige una de la web</small></button>}
          </div>
        )}
      </div>

      <div className="ds-abajo">
          {capa && !error && !ocupado
            ? (
              <div className="ds-acciones" role="toolbar" aria-label={`Acciones: ${nombreCapa(capa)}`}>
                <button type="button" id="capa-duplicar" onClick={duplicar}>Duplicar</button>
                <button type="button" onClick={() => centrar('x')}>Centrar ↔</button>
                <button type="button" onClick={() => centrar('y')}>Centrar ↕</button>
                <button type="button" disabled={p.capas.at(-1)?.id === sel} onClick={() => mover(1)}>Adelante</button>
                <button type="button" disabled={p.capas[0]?.id === sel} onClick={() => mover(-1)}>Atrás</button>
                <button type="button" id="capa-fijar" aria-pressed={!!capa.fija} onClick={() => cambia(capa.id, { fija: !capa.fija || undefined })}>{capa.fija ? 'Desbloquear' : 'Bloquear'}</button>
                <button type="button" id="capa-quitar" disabled={p.capas.length < 2} onClick={quitar}>Quitar</button>
              </div>
            )
            : <p className={error ? 'error' : 'nota'} role="status">{error || ocupado || aviso || (sola ? '' : deInstagram ? 'Arrastra para mover. Agranda con las esquinas, con dos dedos o con la rueda.' : 'Este tamaño no va a Instagram desde aquí: descárgalo.')}</p>}
          <div className="ds-herramienta">
            {parte === 'plantillas' && (
              <div className="ds-plantillas">
                <ul className="ds-lista">{[SOLA, ...DE_LA_IGLESIA].map((t) => muestra(t, t.id, t.nombre))}</ul>
                {!!web.guardadas?.length && <><h3>Del equipo</h3><ul className="ds-lista">{web.guardadas.map((g) => muestra(g.plantilla, `g${g.id}`, g.nombre, (g.mia || admin) && <button type="button" className="texto" disabled={borrando} aria-busy={borrando && borrada === g.id} aria-label={`Borrar la plantilla «${g.nombre}»`} onClick={() => borrar(g)}>{borrando && borrada === g.id ? 'Borrando…' : 'Borrar'}</button>))}</ul></>}
                <h3>Traer de la web</h3>
                {grupos.map((g) => (
                  <details key={g} className="ds-traer" open={g === cual?.grupo}>
                    <summary>{g}</summary>
                    {web.traidos.filter((t) => t.grupo === g).map((t) => <button key={t.nombre + t.nota} type="button" aria-pressed={cual === t} onClick={() => traer(t)}><b>{t.nombre}</b>{t.nota && <span>{t.nota}</span>}</button>)}
                  </details>
                ))}
              </div>
            )}
            {parte === 'texto' && (texto ? (
              <PanelTexto
                c={texto} formato={formato} fondo={colorDeLetras(p)} campo={escrito} pon={(x, g) => cambia(texto.id, x, true, g && `${g}-${texto.id}`)}
                llena={texto.campo && (texto.mano
                  ? cual && <button type="button" className="texto" onClick={() => { const nuevo = llenar({ ...p, capas: [{ ...texto, mano: false }] }, cual, web.hoy).capas[0]; cambia(texto.id, { mano: false, texto: (nuevo as CapaTexto).texto }); }}>Volver a llenarlo con {cual.nombre}</button>
                  : <small>Se llena con {cual?.nombre ?? 'lo que traigas de la web'}.</small>)}
              />
            ) : (
              <div className="ds-vacio"><p>Toca un texto de la hoja para cambiarlo.</p><button type="button" className="boton" onClick={agregarTexto}>Agregar texto</button></div>
            ))}
            {parte === 'foto' && (
              <div className="ds-foto">
                {marco?.src && !marco.imagen && (
                  <div className="ds-par" role="group" aria-label="Al elegir una foto">
                    <button type="button" aria-pressed={!sumar} onClick={() => setSumar(false)}>Cambiar la foto</button>
                    <button type="button" id="foto-sumar" aria-pressed={sumar} onClick={() => setSumar(true)}>Sumar otra</button>
                  </div>
                )}
                {!marco?.imagen && (
                  <div className="ds-fotos">
                    <button type="button" className="mas" disabled={!!ocupado} aria-busy={gira('subir')} onClick={elegirArchivos}>{subirDice}</button>
                    {lista.map((x, i) => <button key={x.grande} type="button" aria-pressed={!sumar && marco?.src === x.grande} aria-label={x.alt || `Foto ${i + 1}`} onClick={() => ponerFoto(x.grande)}><img src={x.chica} alt="" loading="lazy" /></button>)}
                  </div>
                )}
                {marco?.src && (
                  <>
                    <div className="ds-rapidos">
                      <button type="button" id="foto-recortar" className="boton" aria-pressed={dentro(marco)} onClick={() => recortar(marco)}>{!dentro(marco) ? 'Recortar' : colocar(marco, formato).w >= ANCHO - 20 ? 'Mover el marco' : 'Listo'}</button>
                      <button type="button" id="foto-llenar" className="boton" onClick={() => llenarHoja(marco, false)}>Llenar la hoja</button>
                      {entera < 0.98 && <button type="button" id="foto-completa" className="boton" onClick={() => cambia(marco.id, { zoom: entera, fx: 0.5, fy: 0.5 })}>Ver completa</button>}
                      {!marco.imagen && p.capas[0]?.id !== marco.id && <button type="button" id="foto-fondo" className="boton" onClick={() => llenarHoja(marco, true)}>Poner de fondo</button>}
                      <button type="button" id="foto-circulo" className="boton" onClick={() => { const { x, y, w, h } = colocar(marco, formato), l = Math.min(w, h, 640); setSel(marco.id); setSuelta((v) => ({ ...v, [marco.id]: false })); cambia(marco.id, { ...devolver({ ...marco, ancla: 'sigue' }, x + (w - l) / 2, y + (h - l) / 2, l, l, formato), ancla: marco.por?.[formato] ? marco.ancla : 'sigue', zoom: Math.max(1, marco.zoom), radio: 1 }); }}>En círculo</button>
                      <button type="button" className="boton" onClick={() => (marcos.length > 1 ? poner((v) => ({ ...v, capas: v.capas.filter((c) => c.id !== marco.id) })) : cambia(marco.id, { src: null }))}>Quitar</button>
                    </div>
                    {dentro(marco)
                      ? <Rango nombre="Tamaño" valor={Math.log2(marco.zoom)} min={Math.min(Math.log2(entera), Math.log2(marco.zoom), -2)} max={Math.log2(MAX_ZOOM)} pon={(v) => cambia(marco.id, { zoom: 2 ** v }, true, `zoom-${marco.id}`)} />
                      : <small>Arrástrala para moverla. Las esquinas la agrandan y los lados la recortan.</small>}
                    <PanelFoto c={marco} fondo={p.fondo} pon={(x, g) => cambia(marco.id, x, true, g && `${g}-${marco.id}`)} />
                  </>
                )}
              </div>
            )}
            {parte === 'fondo' && <PanelFondo p={p} fotos={lista} tapado={tapado} dejarVer={dejarVer} pon={(x, g) => poner((v) => ({ ...v, ...x }), g ? { grupo: g } : {})} ponCapa={(id, x, g) => cambia(id, x, true, `${g}-${id}`)} borrosa={borrosa} mover={(id) => { setSel(id); setParte('foto'); }} />}
            {parte === 'capas' && (
              <div className="ds-capas">
                <div className="ds-nuevos" role="group" aria-label="Agregar">
                  <button type="button" id="agregar-logo" className="boton" onClick={() => ponerLogo()}><img src={web.logos.principal} alt="" />Logo de la iglesia</button>
                  <button type="button" id="agregar-imagen" className="boton" disabled={!!ocupado} aria-busy={gira('imagen')} onClick={() => entradaImagen.current?.click()}>+ Imagen</button>
                  {NUEVOS.map(([nom, pone]) => <button key={nom} type="button" className="boton" onClick={pone}>+ {nom}</button>)}
                </div>
                {(capa?.tipo === 'forma' || capa?.tipo === 'logo') && <PanelElemento c={capa} logos={web.logos} fondo={colorDeLetras(p)} pon={(x, g) => cambia(capa.id, x as Partial<Capa>, true, g && `${g}-${capa.id}`)} />}
                {capa?.tipo === 'velo' && <Rango nombre="Franja" valor={capa.fuerza ?? 1} max={1.6} pon={(fuerza) => cambia(capa.id, { fuerza }, true, `fuerza-${capa.id}`)} />}
                <ol>
                  {[...p.capas].reverse().map((c) => (
                    <li key={c.id}><button type="button" aria-pressed={sel === c.id} onClick={() => setSel(c.id)}><b>{nombreCapa(c)}</b><span>{c.fija ? 'Bloqueado' : c.tipo === 'texto' ? c.texto.replace(/\s+/g, ' ').slice(0, 28) : ''}</span></button></li>
                  ))}
                </ol>
              </div>
            )}
            {parte === 'guardar' && (
              <div className="ds-guardar">
                <div className="ds-fila">
                  <div className="ds-par" role="group" aria-label="Archivo">
                    <button type="button" aria-pressed={tipo === 'jpg'} onClick={() => setTipo('jpg')}>JPG</button>
                    <button type="button" aria-pressed={tipo === 'png'} onClick={() => setTipo('png')}>PNG</button>
                  </div>
                  <small>{f.nombre}, {f.salida[0]} × {f.salida[1]}</small>
                </div>
                <div className="acciones">
                  <button type="button" className="boton" disabled={!!ocupado || sola} aria-busy={gira('descargar')} onClick={descargar}>Descargar</button>
                  <button type="button" className="boton" disabled={!!ocupado || sola} aria-busy={gira('compartir')} onClick={compartir}>Compartir</button>
                </div>
                {web.guardadas && (nombrando ? (
                  <form className="ds-nombrar" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) guardarComo(); }}>
                    <label htmlFor={idNombre}>Nombre de la plantilla</label>
                    <input id={idNombre} value={nombre} maxLength={MAX_NOMBRE} autoFocus placeholder="Campamento con fecha" onChange={(e) => setNombre(e.target.value)} />
                    <small>Las fotos que subiste se quedan guardadas con la plantilla.</small>
                    <div className="acciones">
                      <button type="submit" className="boton fuerte" disabled={!nombre.trim() || !!ocupado} aria-busy={gira('plantilla')}>{gira('plantilla') ? 'Guardando…' : 'Guardar plantilla'}</button>
                      <button type="button" className="texto" onClick={() => setNombrando(false)}>Cancelar</button>
                    </div>
                  </form>
                ) : <button type="button" className="texto" disabled={!!ocupado || sola} onClick={() => setNombrando(true)}>Guardar como plantilla</button>)}
              </div>
            )}
          </div>
          <nav className="ds-partes" aria-label="Herramientas">
            {PARTES.map(([k, nom]) => <button key={k} type="button" id={`parte-${k}`} aria-pressed={parte === k} onClick={() => setParte(k)}>{nom}</button>)}
          </nav>
          <input ref={entradaImagen} type="file" hidden accept="image/*,.svg" aria-label="Imagen para el diseño" onChange={(e) => { elegirImagen(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={entrada} type="file" hidden multiple={propio !== 'historia' && caben > 1} accept={propio === 'historia' ? 'image/*,video/*' : 'image/*'} aria-label="Fotos para Instagram" onChange={(e) => { elegirFotos([...(e.target.files ?? [])]); e.target.value = ''; }} />
      </div>
    </dialog>
  );
}
