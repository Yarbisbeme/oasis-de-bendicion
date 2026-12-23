'use client';

import { useEffect, useRef, useState } from 'react';
import type { Fragmento } from './unir';
import type { AudioAbierto } from './subir';

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Se elige qué parte del audio suena, oyéndola con la foto delante. */
export function ElegirMusica({ audio, foto, tope, usar, cancelar, otro }: { audio: AudioAbierto; foto: string; tope: number; usar: (f: Fragmento) => void; cancelar: () => void; otro: () => void }) {
  const { url, duracion, nombre } = audio;
  const dialogo = useRef<HTMLDialogElement>(null), sonido = useRef<HTMLAudioElement>(null);
  const [desde, setDesde] = useState(0), [dura, setDura] = useState(Math.min(15, duracion)), [suena, setSuena] = useState(false);
  const largo = Math.min(dura, tope, duracion), inicio = Math.min(desde, Math.max(0, duracion - largo));

  useEffect(() => { dialogo.current?.showModal(); }, []);
  // al mover el comienzo se oye desde ahí
  useEffect(() => { if (sonido.current) sonido.current.currentTime = inicio; }, [inicio, url]);

  const tocar = () => {
    const a = sonido.current!;
    if (!a.paused) return a.pause();
    if (a.currentTime < inicio || a.currentTime >= inicio + largo) a.currentTime = inicio;
    a.play().catch(() => {});
  };

  return (
    <dialog ref={dialogo} className="dialogo recorte" aria-labelledby="musica-t" onCancel={(e) => { e.preventDefault(); cancelar(); }}>
      <h2 id="musica-t">Elige qué parte suena</h2>
      <p className="musica-nombre">{nombre}</p>
      <img className="musica-foto" src={foto} alt="" />
      <audio ref={sonido} src={url} preload="auto" onPlay={() => setSuena(true)} onPause={() => setSuena(false)}
        onEnded={(e) => { e.currentTarget.currentTime = inicio; e.currentTarget.play().catch(() => {}); }}
        onTimeUpdate={(e) => { if (e.currentTarget.currentTime >= inicio + largo) e.currentTarget.currentTime = inicio; }} />
      <div className="acciones"><button type="button" className="boton" onClick={tocar}>{suena ? 'Pausar' : 'Escuchar'}</button><button type="button" className="boton" onClick={otro}>Otro audio</button></div>
      {duracion - largo >= 0.1 && <label className="rango">Empieza en {reloj(inicio)}<input type="range" min={0} max={duracion - largo} step={0.1} value={inicio} onChange={(e) => setDesde(+e.target.value)} /></label>}
      {duracion > 3.5 && <label className="rango">Dura {Math.round(largo)} segundos<input type="range" min={3} max={Math.min(tope, duracion)} step={0.5} value={largo} onChange={(e) => setDura(+e.target.value)} /></label>}
      <p className="nota">Usa música propia o con permiso. Si es una canción comercial, Instagram puede silenciar la historia.</p>
      <div className="acciones">
        <button type="button" className="boton" onClick={cancelar}>Cancelar</button>
        <button type="button" className="boton fuerte" onClick={() => usar({ desde: inicio, dura: largo })}>Poner música</button>
      </div>
    </dialog>
  );
}
