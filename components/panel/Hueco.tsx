'use client';

import { useId, useRef, useState } from 'react';
import { esVideo, type Foto, type Medio } from '@/contenido/tipos';
import { Icono } from './Iconos';
import { Recortador } from './Recortador';
import { RecortadorVideo } from './RecortadorVideo';
import { abrirFoto, abrirVideo, subirFoto, subirTramo, subirVideo, type Corte, type VideoAbierto } from './subir';
import type { Tramo } from './video';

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
  const [foto, setFoto] = useState<ImageBitmap | null>(null);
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
    try { setFoto(await abrirFoto(archivo)); } catch (e) { setError((e as Error).message); }
  }
  const usar = (corte: Corte) => {
    const f = foto!;
    setFoto(null);
    // la descripción era de la foto anterior: se pide una nueva
    trabajar(async () => { try { return await subirFoto(f, corte, '', setAvance); } finally { f.close(); } });
  };
  const cerrarClip = () => { URL.revokeObjectURL(clip!.url); setClip(null); };
  const usarClip = (tramo: Tramo) => {
    const { archivo } = clip!;
    cerrarClip();
    trabajar(() => subirTramo(archivo, tramo, setAvance));
  };

  return (
    <div className="hueco">
      <button type="button" className={medio ? 'marco' : 'marco nuevo'} disabled={subiendo || preparando} aria-label={`${medio ? 'Cambiar' : 'Agregar'}: ${etiqueta}`} onClick={() => entrada.current?.click()}>
        {medio && (esVideo(medio)
          ? <video key={medio.video} src={medio.video} poster={medio.poster} muted loop playsInline preload="none" onPointerEnter={(e) => { e.currentTarget.play().catch(() => {}); }} onPointerLeave={(e) => e.currentTarget.pause()} />
          : <img src={medio.src} srcSet={medio.srcSet} sizes="200px" alt="" loading="lazy" />)}
        <span className="orden">{subiendo ? `${avance < 1 ? 'Preparando y subiendo' : 'Terminando'} ${Math.round(avance * 100)} %` : preparando ? 'Abriendo…' : medio ? <><Icono nombre="foto" />Cambiar</> : <><Icono nombre="mas" />Agregar</>}</span>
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
      {foto && <Recortador foto={foto} usar={usar} cancelar={() => { foto.close(); setFoto(null); }} />}
      {clip && <RecortadorVideo video={clip} usar={usarClip} cancelar={cerrarClip} />}
    </div>
  );
}

export const HuecoFoto = (p: Omit<Props, 'video' | 'medio' | 'cambiar'> & { foto: Foto; cambiar: (f: Foto) => void }) => {
  const { foto, cambiar, ...resto } = p;
  return <Hueco {...resto} medio={foto} cambiar={(m) => { if (!esVideo(m)) cambiar(m); }} />;
};
