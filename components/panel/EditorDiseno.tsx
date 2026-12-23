'use client';

import type Konva from 'konva';
import Link from 'next/link';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { guardarInstagram } from '@/app/(panel)/panel/acciones';
import { guardarPlantilla } from '@/app/(panel)/panel/(dentro)/disenos/acciones';
import { COLORES, MAX_ZOOM, type Traido } from '@/contenido/diseno';
import { MAX_ALT } from '@/contenido/instagram';
import { ALTO_BASE, ANCHO, FORMATOS, formatoDe, llenar, leidoDe, tamDe, MAX_CAPAS, MAX_NOMBRE, MAX_TEXTO_CAPA, nombreCapa, type Capa, type CapaFoto, type CapaTexto, type Formato, type Plantilla, type Tinta } from '@/contenido/plantillas';
import type { Web } from './Disenos';
import { imagenDe, Lienzo } from './HojaDiseno';
import { abrirFoto, prepararOriginal, subirDePlantilla, subirTemporales } from './subir';

/* El editor: la hoja arriba, una sola barra de herramientas abajo y, encima de ella, lo de la herramienta elegida.
   Se toca para elegir, se arrastra para mover y con las asas cambia el tamaño. Escribir es en un campo de verdad,
   que en el celular abre el teclado normal. Al terminar se elige el tamaño y qué hacer con la imagen. */

const PARTES = [['texto', 'Texto'], ['foto', 'Foto'], ['color', 'Color'], ['capas', 'Capas']] as const;
type Parte = (typeof PARTES)[number][0];
type Props = { inicial: Plantilla; web: Web; cual: Traido | null; cerrar: () => void };

/** Deshacer y rehacer. Lo que se escribe seguido en la misma capa, o un arrastre entero, cuenta como un solo paso. */
type Paso = { grupo?: string; cierra?: string };
function useHistorial(inicial: Plantilla) {
  const [h, setH] = useState({ pasado: [] as Plantilla[], hoy: inicial, futuro: [] as Plantilla[], grupo: '' });
  const poner = (p: Plantilla | ((v: Plantilla) => Plantilla), { grupo = '', cierra }: Paso = {}) => setH((v) => {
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

export default function EditorDiseno({ inicial, web, cual, cerrar }: Props) {
  const { p, poner, deshacer, rehacer } = useHistorial(inicial);
  const [formato, setFormato] = useState<Formato>('post');
  const [sel, setSel] = useState<string | null>(null), [parte, setParte] = useState<Parte>('texto');
  const [vista, setVista] = useState<'editar' | 'guardar'>('editar');
  const [propias, setPropias] = useState<{ url: string; archivo: Blob }[]>([]);
  const [error, setError] = useState(''), [aviso, setAviso] = useState<React.ReactNode>(''), [ocupado, setOcupado] = useState<string | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null), lugar = useRef<HTMLDivElement>(null), escrito = useRef<HTMLTextAreaElement>(null), entrada = useRef<HTMLInputElement>(null);
  const escenario = useRef<Konva.Stage | null>(null);
  const ancho = useMedida(lugar, formato);

  useEffect(() => { dialogo.current?.showModal(); dialogo.current?.focus(); }, []);
  // cerrar la pestaña con un diseño a medias pierde el trabajo: el navegador pregunta antes
  useEffect(() => {
    const antes = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', antes);
    return () => window.removeEventListener('beforeunload', antes);
  }, []);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const capa = p.capas.find((c) => c.id === sel) ?? null;
  const texto = capa?.tipo === 'texto' ? capa : null;
  const marcos = p.capas.filter((c): c is CapaFoto => c.tipo === 'foto'), marco = capa?.tipo === 'foto' ? capa : marcos[0] ?? null;

  const cambia = (id: string, cambio: Partial<Capa>, final = true, grupo = '') =>
    poner((v) => ({ ...v, capas: v.capas.map((c) => (c.id === id ? ({ ...c, ...cambio } as Capa) : c)) }), grupo ? { grupo } : final ? { cierra: `mover-${id}` } : { grupo: `mover-${id}` });
  const elegir = (id: string | null) => {
    setSel(id);
    const c = p.capas.find((x) => x.id === id);
    if (c?.tipo === 'texto') setParte('texto'); else if (c?.tipo === 'foto') setParte('foto');
  };
  const escribir = (id: string) => { setSel(id); setParte('texto'); requestAnimationFrame(() => escrito.current?.focus()); };

  function agregarTexto() {
    if (p.capas.length >= MAX_CAPAS) return setError(`Caben ${MAX_CAPAS} capas como máximo.`);
    const c: CapaTexto = { id: nuevoId('texto'), tipo: 'texto', texto: 'Escribe aquí', x: 76, y: 560, w: 928, h: 220, ancla: 'sigue', tam: 96, letra: 'titulo', peso: 700, linea: 1, espacio: -0.03, color: 'texto', alinear: 'left', vertical: 'top', ajustar: true };
    poner((v) => ({ ...v, capas: [...v.capas, c] }));
    escribir(c.id);
  }
  function ponerFoto(src: string) {
    setError('');
    if (marco) return cambia(marco.id, { src, fx: 0.5, fy: 0.25, zoom: 1 });
    if (p.capas.length >= MAX_CAPAS) return setError(`Caben ${MAX_CAPAS} capas como máximo.`);
    const c: CapaFoto = { id: nuevoId('foto'), tipo: 'foto', src, fx: 0.5, fy: 0.25, zoom: 1, x: 0, y: 0, w: ANCHO, h: ALTO_BASE * 0.6, ancla: 'escala' };
    poner((v) => ({ ...v, capas: [c, ...v.capas] }));
    setSel(c.id);
  }
  async function subirPropia(archivo?: File) {
    if (!archivo) return;
    setError(''); setOcupado('Abriendo la foto…');
    try {
      const abierta = await abrirFoto(archivo), blob = await prepararOriginal(abierta).finally(() => abierta.close()), url = URL.createObjectURL(blob);
      urls.current.push(url);
      setPropias((v) => [{ url, archivo: blob }, ...v]);
      ponerFoto(url);
    } catch (e) { setError((e as Error).message); }
    setOcupado(null);
  }
  const mover = (paso: -1 | 1) => poner((v) => {
    const i = v.capas.findIndex((c) => c.id === sel), j = i + paso;
    if (i < 0 || j < 0 || j >= v.capas.length) return v;
    const capas = [...v.capas];
    [capas[i], capas[j]] = [capas[j], capas[i]];
    return { ...v, capas };
  });
  const quitar = () => { if (p.capas.length > 1) { poner((v) => ({ ...v, capas: v.capas.filter((c) => c.id !== sel) })); setSel(null); } };

  /* ---------- guardar ---------- */

  const [tipo, setTipo] = useState<'jpg' | 'png'>('jpg'), [nombre, setNombre] = useState(''), [nombrando, setNombrando] = useState(false);
  const idNombre = useId(), f = formatoDe(formato);
  const archivoDe = () => `${(p.capas.find((c) => c.tipo === 'texto' && c.campo === 'titulo') as CapaTexto | undefined)?.texto.normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 40) || 'diseno'}-${formato}.${tipo}`;
  const hacer = async (que: string, tarea: () => Promise<void>) => {
    setError(''); setAviso(''); setOcupado(que);
    try { await document.fonts.ready; await tarea(); } catch (e) { setError(e instanceof Error && e.message ? e.message : 'No se pudo. Inténtalo otra vez.'); }
    setOcupado(null);
  };
  const imagen = () => imagenDe(escenario.current!, formato, tipo);

  const descargar = () => hacer('Preparando la imagen…', async () => {
    const url = URL.createObjectURL(await imagen()), a = document.createElement('a');
    a.href = url; a.download = archivoDe(); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    setAviso('Lista. Búscala en tus descargas.');
  });
  const compartir = () => hacer('Preparando la imagen…', async () => {
    const blob = await imagen(), archivo = new File([blob], archivoDe(), { type: blob.type });
    if (!navigator.canShare?.({ files: [archivo] })) throw new Error('Este navegador no deja compartir archivos. Usa Descargar.');
    await navigator.share({ files: [archivo] }).catch((e) => { if ((e as Error).name !== 'AbortError') throw e; });
  });
  const aInstagram = () => hacer('Subiendo…', async () => {
    const foto = URL.createObjectURL(await imagenDe(escenario.current!, formato, 'jpg'));
    const medios = await subirTemporales([{ foto, alt: leidoDe(p, MAX_ALT), ...(formato === 'historia' && { historia: true as const }) }], (a) => setOcupado(`Subiendo ${Math.round(a * 100)} %`)).finally(() => URL.revokeObjectURL(foto));
    const r = await guardarInstagram(null, { texto: '', medios });
    if (!r.ok) throw new Error(r.error);
    setAviso(<>Quedó en <Link href="/panel/instagram" onClick={cerrar}>Instagram</Link>, lista para ponerle el texto y publicarla.</>);
  });
  const guardarComo = () => hacer('Guardando…', async () => {
    // las fotos que se subieron aquí todavía no están en el almacén
    let capas = p.capas;
    for (const c of p.capas) {
      if (c.tipo !== 'foto' || !c.src?.startsWith('blob:')) continue;
      const propia = propias.find((x) => x.url === c.src);
      const src = propia ? await subirDePlantilla(propia.archivo) : null;
      capas = capas.map((x) => (x.id === c.id ? { ...x, src } as CapaFoto : x));
    }
    const r = await guardarPlantilla({ ...p, nombre: nombre.trim(), capas });
    if (!r.ok) throw new Error(r.error);
    setNombrando(false);
    setAviso(`Guardada como «${nombre.trim()}». Ya la ve todo el equipo.`);
  });

  const lista = [...propias.map((x) => ({ grande: x.url, chica: x.url, alt: 'Tu foto' })), ...web.fotos];

  return (
    <dialog ref={dialogo} tabIndex={-1} className="ds-editor" aria-label="Editar el diseño" onCancel={(e) => { e.preventDefault(); if (vista === 'guardar') setVista('editar'); else cerrar(); }}>
      <header className="ds-arriba">
        {vista === 'editar'
          ? <button type="button" className="texto" onClick={cerrar}>Plantillas</button>
          : <button type="button" className="texto" onClick={() => { setVista('editar'); setAviso(''); setError(''); }}>Seguir editando</button>}
        {vista === 'editar' && (
          <div className="ds-deshacer">
            <button type="button" aria-label="Deshacer" disabled={!deshacer} onClick={() => deshacer?.()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg></button>
            <button type="button" aria-label="Rehacer" disabled={!rehacer} onClick={() => rehacer?.()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg></button>
          </div>
        )}
        {vista === 'editar' ? <button type="button" className="boton fuerte" onClick={() => { setSel(null); setVista('guardar'); }}>Listo</button> : <span />}
      </header>

      <div ref={lugar} className={vista === 'editar' ? 'ds-mesa' : 'ds-mesa chica'}>
        {ancho > 0 && (
          <div className="ds-papel" style={{ width: ancho }}>
            <Lienzo p={p} formato={formato} ancho={ancho} logo={web.logo} escenario={escenario} editar={vista === 'editar' ? { sel, elegir, cambia, escribir } : undefined} />
          </div>
        )}
      </div>

      {vista === 'editar' ? (
        <div className="ds-abajo">
          <p className={error ? 'error' : 'nota'} role="status">{error || ocupado || (capa ? `${nombreCapa(capa)}: arrástralo para moverlo.` : 'Toca algo para cambiarlo. Dos toques en un texto para escribir.')}</p>
          <div className="ds-herramienta">
            {parte === 'texto' && (texto ? (
              <div className="ds-texto">
                <label htmlFor="ds-escrito" className="oculto">Texto de {nombreCapa(texto)}</label>
                <textarea
                  ref={escrito} id="ds-escrito" rows={2} value={texto.texto} maxLength={MAX_TEXTO_CAPA}
                  onChange={(e) => cambia(texto.id, { texto: e.target.value, ...(texto.campo && { mano: true }) }, true, `escribir-${texto.id}`)}
                />
                {texto.campo && (texto.mano
                  ? cual && <button type="button" className="texto" onClick={() => { const nuevo = llenar({ ...p, capas: [{ ...texto, mano: false }] }, cual, web.hoy).capas[0]; cambia(texto.id, { mano: false, texto: (nuevo as CapaTexto).texto }); }}>Volver a llenarlo con {cual.nombre}</button>
                  : <small>Se llena con {cual?.nombre ?? 'lo que elijas en Plantillas'}.</small>)}
                <div className="ds-fila">
                  <label htmlFor="ds-tam">Tamaño</label>
                  <input id="ds-tam" type="range" min={16} max={texto.campo === 'numero' ? 900 : 400} value={Math.round(tamDe(texto, formato))} onChange={(e) => cambia(texto.id, texto.por?.[formato]?.tam ? { por: { ...texto.por, [formato]: { ...texto.por[formato], tam: +e.target.value } } } : { tam: +e.target.value }, true, `tam-${texto.id}`)} />
                  <div className="ds-par" role="group" aria-label="Letra">
                    <button type="button" aria-pressed={texto.letra === 'titulo'} onClick={() => cambia(texto.id, { letra: 'titulo', cursiva: false, peso: texto.peso === 400 ? 700 : texto.peso })}>Aa</button>
                    <button type="button" className="serif" aria-pressed={texto.letra === 'serif'} onClick={() => cambia(texto.id, { letra: 'serif', cursiva: true, peso: 400 })}>Aa</button>
                  </div>
                </div>
                <div className="ds-par ds-alinear" role="group" aria-label="Alinear">
                  {(['left', 'center', 'right'] as const).map((a) => <button key={a} type="button" aria-pressed={texto.alinear === a} onClick={() => cambia(texto.id, { alinear: a })}>{{ left: 'Izquierda', center: 'Centro', right: 'Derecha' }[a]}</button>)}
                </div>
              </div>
            ) : (
              <div className="ds-vacio"><p>Toca un texto de la hoja para cambiarlo.</p><button type="button" className="boton" onClick={agregarTexto}>Agregar texto</button></div>
            ))}
            {parte === 'foto' && (
              <div className="ds-foto">
                <div className="ds-fotos">
                  <button type="button" className="mas" disabled={!!ocupado} onClick={() => entrada.current?.click()}>Subir foto</button>
                  {lista.map((x, i) => <button key={x.grande} type="button" aria-pressed={marco?.src === x.grande} aria-label={x.alt || `Foto ${i + 1}`} onClick={() => ponerFoto(x.grande)}><img src={x.chica} alt="" loading="lazy" /></button>)}
                </div>
                {marco && (
                  <div className="ds-fila">
                    <label htmlFor="ds-zoom">Acercar</label>
                    <input id="ds-zoom" type="range" min={1} max={MAX_ZOOM} step={0.01} value={marco.zoom} disabled={!marco.src} onChange={(e) => cambia(marco.id, { zoom: +e.target.value }, true, `zoom-${marco.id}`)} />
                    {marco.src && <button type="button" className="texto" onClick={() => cambia(marco.id, { src: null })}>Quitar</button>}
                  </div>
                )}
                <input ref={entrada} type="file" hidden accept="image/*" aria-label="Foto para el diseño" onChange={(e) => { subirPropia(e.target.files?.[0]); e.target.value = ''; }} />
              </div>
            )}
            {parte === 'color' && (
              <div className="ds-color">
                <div className="ds-colores" role="group" aria-label="Fondo">
                  {COLORES.map((c) => <button key={c.hex} type="button" aria-pressed={p.fondo === c.hex} aria-label={c.nombre} title={c.nombre} style={{ background: c.hex }} onClick={() => poner((v) => ({ ...v, fondo: c.hex }))} />)}
                </div>
                {texto && (
                  <div className="ds-par" role="group" aria-label={`Color de ${nombreCapa(texto)}`}>
                    {([['texto', 'Normal'], ['acento', 'Resaltado'], ['#ffffff', 'Blanco'], ['#141518', 'Negro']] as [Tinta, string][]).map(([t, nom]) => (
                      <button key={t} type="button" aria-pressed={texto.color === t} onClick={() => cambia(texto.id, { color: t })}>{nom}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {parte === 'capas' && (
              <div className="ds-capas">
                <ol>
                  {[...p.capas].reverse().map((c) => (
                    <li key={c.id}><button type="button" aria-pressed={sel === c.id} onClick={() => setSel(c.id)}><b>{nombreCapa(c)}</b>{c.tipo === 'texto' && <span>{c.texto.replace(/\s+/g, ' ').slice(0, 28)}</span>}</button></li>
                  ))}
                </ol>
                <div className="acciones chicas">
                  <button type="button" disabled={!capa || p.capas.at(-1)?.id === sel} onClick={() => mover(1)}>Al frente</button>
                  <button type="button" disabled={!capa || p.capas[0]?.id === sel} onClick={() => mover(-1)}>Atrás</button>
                  <button type="button" disabled={!capa || p.capas.length < 2} onClick={quitar}>Quitar</button>
                  <button type="button" onClick={agregarTexto}>Agregar texto</button>
                </div>
              </div>
            )}
          </div>
          <nav className="ds-partes" aria-label="Herramientas">
            {PARTES.map(([k, nom]) => <button key={k} type="button" aria-pressed={parte === k} onClick={() => setParte(k)}>{nom}</button>)}
          </nav>
        </div>
      ) : (
        <div className="ds-guardar">
          <h2>Tamaño</h2>
          <div role="radiogroup" aria-label="Tamaño" className="ds-tamanos">
            {FORMATOS.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={formato === x.id} onClick={() => setFormato(x.id)}><span>{x.nombre}</span><small>{x.salida[0]} × {x.salida[1]}</small></button>
            ))}
          </div>
          <div className="ds-archivo">
            <span>Archivo</span>
            <div className="ds-par" role="group" aria-label="Archivo">
              <button type="button" aria-pressed={tipo === 'jpg'} onClick={() => setTipo('jpg')}>JPG</button>
              <button type="button" aria-pressed={tipo === 'png'} onClick={() => setTipo('png')}>PNG</button>
            </div>
          </div>
          <p className={error ? 'error' : 'nota'} role="status">{error || ocupado || aviso}</p>
          {nombrando ? (
            <form className="ds-nombrar" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) guardarComo(); }}>
              <label htmlFor={idNombre}>Nombre de la plantilla</label>
              <input id={idNombre} value={nombre} maxLength={MAX_NOMBRE} autoFocus placeholder="Campamento con fecha" onChange={(e) => setNombre(e.target.value)} />
              <div className="acciones">
                <button type="submit" className="boton fuerte" disabled={!nombre.trim() || !!ocupado}>Guardar plantilla</button>
                <button type="button" className="texto" onClick={() => setNombrando(false)}>Cancelar</button>
              </div>
            </form>
          ) : (
            <div className="ds-salidas">
              {f.instagram
                ? <button type="button" className="boton fuerte" disabled={!!ocupado} onClick={aInstagram}>Usar en Instagram</button>
                : <button type="button" className="boton fuerte" disabled={!!ocupado} onClick={descargar}>{formato === 'hoja' ? 'Descargar para imprimir' : 'Descargar'}</button>}
              <div>
                {f.instagram
                  ? <button type="button" className="texto" disabled={!!ocupado} onClick={descargar}>Descargar</button>
                  : <button type="button" className="texto" disabled={!!ocupado} onClick={compartir}>Compartir</button>}
                <button type="button" className="texto" disabled={!!ocupado} onClick={() => setNombrando(true)}>Guardar como plantilla</button>
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
