'use client';

import { useDeferredValue, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { COLORES, ESTILOS, MAX_DETALLE, MAX_TITULO_DISENO, MAX_ZOOM, tonos, type Diseno, type FotoWeb, type Traido } from '@/contenido/diseno';
import { Pieza } from './Pieza';
import { ANCHO, altoDe, cargarFoto, completa, dibujar, veloDe } from './lienzo';
import { abrirFoto, prepararOriginal } from './subir';
import './estudio.css';

/** Una foto del equipo que todavía no se ha subido. */
export type Propia = { url: string; archivo: Blob };
export type Mesa = { d: Diseno; propia: Propia | null };

type Props = {
  mesa: Mesa; setMesa: Dispatch<SetStateAction<Mesa>>; traidos: Traido[]; fotos: FotoWeb[]; logo: string; hoy: NonNullable<Diseno['fecha']>;
  historia: boolean;
  /** Fotos ya elegidas: se editan una por una. */
  archivos: File[];
  /** Cuántas más caben en la publicación, contando esta. */
  caben: number;
  /** "resto": las que faltan por editar. */
  usar: (imagen: Blob, resto: File[]) => void;
  conVideo: (archivo: File) => void; cerrar: () => void;
};
const PARTES = [['estilo', 'Estilo'], ['foto', 'Foto'], ['texto', 'Texto'], ['color', 'Color']] as const;

/** La foto sola o con un diseño. Se trabaja sobre la pieza misma: se escribe encima, se arrastra la foto y cada miniatura enseña cómo quedaría. */
export default function Estudio({ mesa, setMesa, traidos, fotos, logo, hoy, historia, archivos, caben, usar, conVideo, cerrar }: Props) {
  const { d, propia } = mesa, dialogo = useRef<HTMLDialogElement>(null), entrada = useRef<HTMLInputElement>(null), hoja = useRef<HTMLDivElement | null>(null);
  const [parte, setParte] = useState<(typeof PARTES)[number][0]>(d.foto ? 'estilo' : 'foto'), [foto, setFoto] = useState<HTMLImageElement | null>(null);
  const [resto, setResto] = useState<File[]>([]), [muestra, setMuestra] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState(''), [cabe, setCabe] = useState(true), [ocupado, setOcupado] = useState(false);
  const lento = useDeferredValue(d);
  // con un estilo hace falta una foto: si no hay, se pone la primera de la web
  const cambia = (p: Partial<Diseno>) => setMesa((m) => { const n = { ...m.d, ...p }; return { ...m, d: n.foto || n.estilo === 'foto' || n.estilo === 'letras' ? n : { ...n, foto: fotos[0]?.grande ?? null } }; });

  // el foco va al estudio entero: marcar "Cerrar" al entrar confunde
  useEffect(() => {
    dialogo.current?.showModal(); dialogo.current?.focus();
    if (archivos.length) elegir(archivos);
    // las miniaturas enseñan los estilos aunque todavía no haya foto
    if (fotos[0]) cargarFoto(fotos[0].chica).then(setMuestra, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let vivo = true;
    if (!d.foto) return setFoto(null);
    cargarFoto(d.foto).then((f) => vivo && setFoto(f), (e) => vivo && (setFoto(null), setError(e.message)));
    return () => { vivo = false; };
  }, [d.foto]);

  const ponFoto = (src: string) => { setError(''); cambia({ foto: src, x: 0.5, y: 0.25, zoom: 1, ...(d.estilo === 'letras' && { estilo: 'foto' }) }); };
  async function elegir(lista: File[]) {
    if (!lista.length) return;
    const video = lista.find((a) => a.type.startsWith('video/'));
    if (video && historia && lista.length === 1) return conVideo(video);
    if (video) return setError(historia ? 'La historia lleva una sola foto o un video.' : 'Los videos van en Reel o en Historia.');
    const [archivo, ...mas] = lista.slice(0, caben);
    setResto(mas);
    setError(''); setOcupado(true);
    try {
      const abierta = await abrirFoto(archivo), blob = await prepararOriginal(abierta).finally(() => abierta.close()), url = URL.createObjectURL(blob);
      if (propia) URL.revokeObjectURL(propia.url);
      setMesa((m) => ({ ...m, propia: { url, archivo: blob } }));
      ponFoto(url);
      if (lista.length > caben) setError(`Solo caben ${caben} más. Se tomaron las primeras.`);
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  }
  const conFoto = d.estilo !== 'letras', sola = d.estilo === 'foto';
  const entera = foto ? completa({ ancho: foto.naturalWidth, alto: foto.naturalHeight }, ANCHO / altoDe(historia)) : 1;
  const falta = sola ? '' : !d.titulo.trim() ? 'Escribe el título.' : d.titulo.length > MAX_TITULO_DISENO || d.detalle.length > MAX_DETALLE || !cabe ? 'Hay demasiado texto para este estilo. Acórtalo un poco.' : conFoto && !foto ? (d.foto ? '' : 'Elige una foto.') : '';
  async function listo() {
    setOcupado(true); setError('');
    try {
      (document.activeElement as HTMLElement | null)?.blur();
      await document.fonts.ready;
      usar(await dibujar(hoja.current!, d, veloDe(d.estilo, tonos(d.color).claro, historia), conFoto ? foto : null, historia), resto);
    } catch (e) { setError(e instanceof Error && e.name === 'Error' ? e.message : 'No se pudo crear la imagen. Prueba con otra foto.'); setOcupado(false); }
  }

  const lista = [...(propia ? [{ grande: propia.url, chica: propia.url, alt: 'Tu foto' }] : []), ...(d.foto && d.foto !== propia?.url && !fotos.some((f) => f.grande === d.foto) ? [{ grande: d.foto, chica: d.foto, alt: 'La foto de este diseño' }] : []), ...fotos];
  const grupos = [...new Set(traidos.map((t) => t.grupo))];

  return (
    <dialog ref={dialogo} tabIndex={-1} className="estudio" aria-label={historia ? 'Editar la historia' : 'Editar la publicación'} onCancel={(e) => { e.preventDefault(); if (e.target === e.currentTarget) cerrar(); }}>
      <div className="es-mesa">
        <header>
          <button type="button" className="texto" onClick={cerrar}>Cerrar</button>
          <button type="button" className="boton fuerte" disabled={ocupado || !!falta || (conFoto && !foto)} aria-busy={ocupado} onClick={listo}>{ocupado ? 'Un momento…' : resto.length ? 'Siguiente foto' : 'Usar'}</button>
        </header>
        <div className="es-lugar" style={{ '--r': historia ? 9 / 16 : 4 / 5 } as React.CSSProperties}>
          <Pieza d={d} historia={historia} foto={foto} logo={logo} cambia={cambia} cabe={setCabe} hoja={(e) => { hoja.current = e; }} />
          {sola && !d.foto && <button type="button" className="es-subir" disabled={ocupado} onClick={() => entrada.current?.click()}>{historia ? 'Subir foto o video' : 'Subir fotos'}<small>O elige una de la web</small></button>}
        </div>
        <p className={error || falta ? 'error' : 'nota'} role="status">{error || falta || (!sola ? 'Toca el texto para escribir y arrastra la foto.' : d.foto ? 'Arrastra la foto para acomodarla.' : '')}</p>
      </div>

      <div className="es-lado">
        <section className={parte === 'estilo' ? 'ver' : ''} aria-labelledby="es-1">
          <h2 id="es-1">Estilo</h2>
          <div className="es-estilos">
            {ESTILOS.map((e) => (
              <button key={e.id} type="button" aria-pressed={d.estilo === e.id} onClick={() => cambia({ estilo: e.id, ...(e.id === 'fecha' && !d.fecha && { fecha: hoy }) })}>
                <span aria-hidden="true" inert><Pieza d={{ ...lento, estilo: e.id, fecha: lento.fecha ?? hoy }} historia={historia} foto={foto ?? muestra} logo={logo} /></span>{e.nombre}
              </button>
            ))}
          </div>
        </section>
        <section className={parte === 'foto' ? 'ver' : ''} aria-labelledby="es-3">
          <h2 id="es-3">Foto</h2>
          {conFoto && foto && <label className="rango">Acercar<input type="range" min={sola ? entera : 1} max={MAX_ZOOM} step={0.001} value={sola ? d.zoom : Math.max(1, d.zoom)} onChange={(e) => cambia({ zoom: +e.target.value })} /></label>}
          {sola && foto && entera < 0.98 && <div className="acciones chicas"><button type="button" onClick={() => cambia({ zoom: d.zoom < 1 ? 1 : entera })}>{d.zoom < 1 ? 'Llenar todo el espacio' : 'Ver la foto completa'}</button></div>}
          <div className="es-fotos">
            <button type="button" className="mas" disabled={ocupado} onClick={() => entrada.current?.click()}>{historia ? 'Subir foto o video' : 'Subir fotos'}</button>
            {lista.map((f, i) => <button key={f.grande} type="button" aria-pressed={conFoto && d.foto === f.grande} aria-label={f.alt || `Foto ${i + 1}`} onClick={() => ponFoto(f.grande)}><img src={f.chica} alt="" loading="lazy" /></button>)}
          </div>
          <input ref={entrada} type="file" hidden multiple={!historia && caben > 1} accept={historia ? 'image/*,video/*' : 'image/*'} aria-label="Fotos para Instagram" onChange={(e) => { elegir([...(e.target.files ?? [])]); e.target.value = ''; }} />
        </section>
        <section className={parte === 'texto' ? 'ver' : ''} aria-labelledby="es-2">
          <h2 id="es-2">Traer de la web</h2>
          {grupos.map((g) => (
            <div key={g} className="es-traer">
              <h3>{g}</h3>
              {traidos.filter((t) => t.grupo === g).map((t) => (
                <button key={t.nombre + t.nota} type="button" aria-pressed={d.titulo === t.pone.titulo && d.detalle === t.pone.detalle} onClick={() => cambia({ ...t.pone, ...(t.foto && { foto: t.foto, x: 0.5, y: 0.25, zoom: 1 }) })}><b>{t.nombre}</b>{t.nota && <span>{t.nota}</span>}</button>
              ))}
            </div>
          ))}
        </section>
        <section className={parte === 'color' ? 'ver' : ''} aria-labelledby="es-4">
          <h2 id="es-4">Color</h2>
          <div className="es-colores">{COLORES.map((c) => <button key={c.hex} type="button" aria-pressed={d.color === c.hex} aria-label={c.nombre} title={c.nombre} style={{ background: c.hex }} onClick={() => cambia({ color: c.hex })} />)}</div>
        </section>
        <nav className="es-partes" aria-label="Herramientas">{PARTES.map(([k, n]) => <button key={k} type="button" aria-pressed={parte === k} onClick={() => setParte(k)}>{n}</button>)}</nav>
      </div>
    </dialog>
  );
}
