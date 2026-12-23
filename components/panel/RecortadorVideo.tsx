'use client';

import { useEffect, useRef, useState } from 'react';
import { SEGUNDOS, type VideoAbierto } from './subir';
import type { Tramo } from './video';

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

type Props = {
  video: VideoAbierto;
  usar: (t: Tramo) => void;
  cancelar: () => void;
  razon?: number;
  /** Lo más que puede durar. */
  tope?: number;
  nota?: string;
};

/** Se elige el mejor momento y qué parte se ve. Lo demás lo hace el navegador. */
export function RecortadorVideo({ video, usar, cancelar, razon: RAZON = 3 / 4, tope = SEGUNDOS, nota = 'En la web se repite y va sin sonido.' }: Props) {
  const { url, ancho: W, alto: H, duracion } = video;
  const dialogo = useRef<HTMLDialogElement>(null), pantalla = useRef<HTMLVideoElement>(null);
  const [desde, setDesde] = useState(0), [dura, setDura] = useState(Math.min(tope > SEGUNDOS ? tope : 8, duracion)), [lugar, setLugar] = useState(50);
  const alto = Math.min(H, W / RAZON), ancho = alto * RAZON, aLosLados = ancho < W - 1, sobra = aLosLados || alto < H - 1;
  const inicio = Math.min(desde, Math.max(0, duracion - dura));

  useEffect(() => { dialogo.current?.showModal(); }, []);
  useEffect(() => {
    const v = pantalla.current!;
    v.currentTime = inicio;
    v.play().catch(() => {});
    const vuelta = () => { if (v.currentTime >= inicio + dura || v.ended) { v.currentTime = inicio; v.play().catch(() => {}); } };
    v.addEventListener('timeupdate', vuelta);
    v.addEventListener('ended', vuelta);
    return () => { v.removeEventListener('timeupdate', vuelta); v.removeEventListener('ended', vuelta); };
  }, [inicio, dura]);

  return (
    <dialog ref={dialogo} className="dialogo recorte" aria-labelledby="tramo-t" onCancel={(e) => { e.preventDefault(); cancelar(); }}>
      <h2 id="tramo-t">Elige el momento</h2>
      <p>Hasta {tope} segundos. {nota}</p>
      <video ref={pantalla} src={url} muted playsInline style={{ aspectRatio: RAZON, objectPosition: `${lugar}% ${lugar}%` }} />
      {duracion > 3 && (
        <>
          <label className="rango">Empieza en {reloj(inicio)}<input type="range" min={0} max={Math.max(0, duracion - dura)} step={0.1} value={inicio} disabled={duracion - dura < 0.1} onChange={(e) => setDesde(+e.target.value)} /></label>
          <label className="rango">Dura {Math.round(dura)} segundos<input type="range" min={3} max={Math.min(tope, duracion)} step={0.5} value={dura} onChange={(e) => setDura(+e.target.value)} /></label>
        </>
      )}
      {sobra && <label className="rango">{aLosLados ? 'A los lados' : 'Arriba o abajo'}<input type="range" min={0} max={100} value={lugar} onChange={(e) => setLugar(+e.target.value)} /></label>}
      <div className="acciones">
        <button type="button" className="boton" onClick={cancelar}>Cancelar</button>
        <button type="button" className="boton fuerte" onClick={() => usar({ desde: inicio, dura, corte: { x: ((W - ancho) * lugar) / 100, y: ((H - alto) * lugar) / 100, ancho, alto } })}>Usar este video</button>
      </div>
    </dialog>
  );
}
