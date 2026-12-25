'use client';

import { useId, useRef, useState } from 'react';
import { esVideo, type Foto, type Medio } from '@/contenido/tipos';
import { Recortador } from './Recortador';
import { RecortadorVideo } from './RecortadorVideo';
import { abrirFoto, abrirVideo, subirFoto, traerFoto, subirTramo, subirVideo, type Corte, type VideoAbierto } from './subir';
import type { Tramo } from './video';
import { Suave } from './Suave';

type Props = {
  medio: Medio | null;
  cambiar: (m: Medio) => void;
  /** Solo donde cabe un video. */
  video?: boolean;
  etiqueta: string;
  /** Las fotos de adorno no se describen. */
  sinAlt?: boolean;
};

/** Un lugar de la web donde va una foto o un video. */
export function Hueco({ medio, cambiar, video, etiqueta, sinAlt }: Props) {
  const entrada = useRef<HTMLInputElement>(null), id = useId();
  // la foto que se está acomodando: una nueva o la que ya está puesta
  const [mesa, setMesa] = useState<{ foto: ImageBitmap | null; puesta: boolean; error?: string } | null>(null), pedido = useRef(0);
  const [clip, setClip] = useState<VideoAbierto | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [avance, setAvance] = useState<number | null>(null);
  const [error, setError] = useState('');
  const subiendo = avance !== null;

  async function trabajar(tarea: () => Promise<Medio>) {
    setError(''); setAvance(0);
    try { cambiar(await tarea()); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo subir.'); }
    setAvance(null);
  }
  async function elegir(archivo?: File) {
    if (!archivo) return;
    setError('');
    if (archivo.type.startsWith('video/')) {
      if (!video) return setError('Aquí va una foto, no un video.');
      setPreparando(true);
      try {
        const abierto = await abrirVideo(archivo);
        if (abierto) setClip(abierto); else await trabajar(() => subirVideo(archivo, setAvance));
      } catch (e) { setError((e as Error).message); }
      return setPreparando(false);
    }
    const n = ++pedido.current;
    // una foto del teléfono tarda un poco en abrirse: mientras, el marco lo dice
    setPreparando(true);
    try {
      const foto = await abrirFoto(archivo);
      if (n === pedido.current) setMesa((m) => { m?.foto?.close(); return { foto, puesta: false }; }); else foto.close();
    } catch (e) {
      if (mesa) cerrarMesa();
      setError((e as Error).message);
    } finally { if (n === pedido.current) setPreparando(false); }
  }
  async function acomodar(f: Foto) {
    const n = ++pedido.current;
    setError(''); setMesa({ foto: null, puesta: true });
    try {
      const foto = await traerFoto(f);
      if (n === pedido.current) setMesa({ foto, puesta: true }); else foto.close();
    } catch { if (n === pedido.current) setMesa({ foto: null, puesta: true, error: 'No se pudo abrir esta foto. Revisa tu conexión o cámbiala por otra.' }); }
  }
  const cerrarMesa = () => { pedido.current++; mesa?.foto?.close(); setMesa(null); };
  const usar = (corte: Corte) => {
    const { foto, puesta } = mesa!, f = foto!, alt = puesta && medio ? medio.alt : '';
    setMesa(null);
    // si es otra foto, la descripción de la anterior ya no sirve: se pide una nueva
    trabajar(async () => { try { return await subirFoto(f, corte, alt, setAvance); } finally { f.close(); } });
  };
  const cerrarClip = () => { URL.revokeObjectURL(clip!.url); setClip(null); };
  const usarClip = (tramo: Tramo) => {
    const { archivo } = clip!;
    cerrarClip();
    trabajar(() => subirTramo(archivo, tramo, setAvance));
  };

  return (
    <div className="hueco">
      <button type="button" className={medio ? esVideo(medio) ? 'marco' : 'marco foto' : 'marco nuevo'} disabled={subiendo || preparando} aria-label={`${medio ? esVideo(medio) ? 'Cambiar' : 'Acomodar o cambiar' : 'Agregar'}: ${etiqueta}`} onClick={() => (medio && !esVideo(medio) ? acomodar(medio) : entrada.current?.click())}>
        {medio && (esVideo(medio)
          ? <video key={medio.video} src={medio.video} poster={medio.poster} muted loop playsInline preload="none" onPointerEnter={(e) => { e.currentTarget.play().catch(() => {}); }} onPointerLeave={(e) => e.currentTarget.pause()} />
          : <img src={medio.src} srcSet={medio.srcSet} sizes="(min-width:900px) 360px, 45vw" alt="" loading="lazy" />)}
        {(subiendo || preparando || !medio) && <span className="orden">{subiendo ? `${avance < 1 ? 'Subiendo' : 'Terminando'} ${Math.round(avance * 100)} %` : preparando ? 'Abriendo…' : '+ Agregar'}</span>}
        {medio && esVideo(medio) && <span className="es-video">Video</span>}
        {subiendo && <span className="progreso" style={{ width: `${avance * 100}%` }} />}
      </button>
      <input ref={entrada} type="file" hidden accept={video ? 'image/*,video/*' : 'image/*'} onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <p className="error" role="alert">{error}</p>}
      {medio && !sinAlt && (
        <div className="campo"><label htmlFor={id}>Qué se ve</label>
          <input id={id} value={medio.alt} maxLength={160} placeholder="Una joven canta en el culto" onChange={(e) => cambiar({ ...medio, alt: e.target.value })} />
        </div>
      )}
      <Suave encima>{mesa && <Recortador foto={mesa.foto} puesta={mesa.puesta} error={mesa.error} usar={usar} cancelar={cerrarMesa} otra={() => entrada.current?.click()} />}</Suave>
      <Suave encima>{clip && <RecortadorVideo video={clip} usar={usarClip} cancelar={cerrarClip} />}</Suave>
    </div>
  );
}

export const HuecoFoto = (p: Omit<Props, 'video' | 'medio' | 'cambiar'> & { foto: Foto; cambiar: (f: Foto) => void }) => {
  const { foto, cambiar, ...resto } = p;
  return <Hueco {...resto} medio={foto} cambiar={(m) => { if (!esVideo(m)) cambiar(m); }} />;
};
