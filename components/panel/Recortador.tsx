'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ANCHO_MINIMO, type Corte } from './subir';

const RAZON = 3 / 4;

/** Todas las fotos de la web son verticales. Aquí se elige qué parte se ve, para que nadie salga cortado. */
export function Recortador({ foto, usar, cancelar }: { foto: ImageBitmap; usar: (c: Corte) => void; cancelar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null), lienzo = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1), [centro, setCentro] = useState({ x: 0.5, y: 0.5 });
  const agarre = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);

  const entero = Math.min(foto.height, foto.width / RAZON), maximo = Math.min(3, (entero * RAZON) / ANCHO_MINIMO);
  const alto = entero / zoom, ancho = alto * RAZON;
  const limita = (v: number, parte: number) => Math.min(1 - parte / 2, Math.max(parte / 2, v));
  const x = limita(centro.x, ancho / foto.width), y = limita(centro.y, alto / foto.height);
  const corte: Corte = { x: x * foto.width - ancho / 2, y: y * foto.height - alto / 2, ancho, alto };

  useEffect(() => { dialogo.current?.showModal(); }, []);
  useEffect(() => {
    const g = lienzo.current!.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(foto, corte.x, corte.y, corte.ancho, corte.alto, 0, 0, 600, 800);
  });

  const mover = (e: PointerEvent<HTMLCanvasElement>) => {
    const a = agarre.current;
    if (!a) return;
    const caja = e.currentTarget.getBoundingClientRect();
    setCentro({ x: a.cx - ((e.clientX - a.x) / caja.width) * (ancho / foto.width), y: a.cy - ((e.clientY - a.y) / caja.height) * (alto / foto.height) });
  };

  return (
    <dialog ref={dialogo} className="dialogo recorte" aria-labelledby="recorte-t" onCancel={(e) => { e.preventDefault(); cancelar(); }}>
      <h2 id="recorte-t">Elige qué se ve</h2>
      <p>Arrastra la foto hasta que las caras queden dentro.</p>
      <canvas
        ref={lienzo} width={600} height={800} tabIndex={0} aria-label="Foto. Muévela con las flechas del teclado."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); agarre.current = { x: e.clientX, y: e.clientY, cx: x, cy: y }; }}
        onPointerMove={mover} onPointerUp={() => { agarre.current = null; }} onPointerCancel={() => { agarre.current = null; }}
        onKeyDown={(e) => {
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (d) { e.preventDefault(); setCentro({ x: x + d[0] * 0.02, y: y + d[1] * 0.02 }); }
        }}
      />
      <label className="rango">Acercar<input type="range" min={1} max={maximo} disabled={maximo < 1.02} step={0.01} value={zoom} onChange={(e) => { setCentro({ x, y }); setZoom(+e.target.value); }} /></label>
      {ancho < 700 && <p className="aviso">Con este recorte la foto puede verse borrosa en pantallas grandes. Acércala menos o usa una de mejor calidad.</p>}
      <div className="acciones"><button type="button" className="boton" onClick={cancelar}>Cancelar</button><button type="button" className="boton fuerte" onClick={() => usar(corte)}>Usar esta foto</button></div>
    </dialog>
  );
}
