'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ANCHO_MINIMO, pintar, sinBordes, type Corte, type Zona } from './subir';

type Props = {
  /** null mientras se abre. */
  foto: ImageBitmap | null;
  /** La foto ya estaba en la web: si no se mueve nada, no hay que guardarla otra vez. */
  puesta?: boolean;
  /** Ancho entre alto. La web usa 3:4. */
  razon?: number;
  error?: string;
  usar: (c: Corte) => void;
  cancelar: () => void;
  /** Elegir otra foto del equipo. */
  otra: () => void;
};

/** Todas las fotos de la web son verticales. Aquí se elige qué parte se ve, para que nadie salga cortado. */
export function Recortador({ foto, puesta, razon = 3 / 4, error, usar, cancelar, otra }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return (
    <dialog ref={dialogo} className="dialogo recorte" aria-labelledby="recorte-t" onCancel={(e) => { e.preventDefault(); cancelar(); }}>
      <h2 id="recorte-t">Acomoda la foto</h2>
      {foto ? <Mesa key={`${foto.width}x${foto.height}${puesta}`} foto={foto} puesta={puesta} razon={razon} usar={usar} cancelar={cancelar} otra={otra} /> : (
        <>
          <p role={error ? 'alert' : 'status'}>{error || 'Abriendo la foto…'}</p>
          <div className="acciones"><button type="button" className="boton" onClick={cancelar}>Cancelar</button><button type="button" className="boton fuerte" onClick={otra}>Cambiar foto</button></div>
        </>
      )}
    </dialog>
  );
}

function Mesa({ foto, puesta, razon: RAZON, usar, cancelar, otra }: Omit<Props, 'foto' | 'error' | 'razon'> & { foto: ImageBitmap; razon: number }) {
  const lienzo = useRef<HTMLCanvasElement>(null), agarre = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const [limpia] = useState(() => sinBordes(foto)), [quitar, setQuitar] = useState(!!limpia);
  const [zoom, setZoom] = useState(1), [centro, setCentro] = useState({ x: 0.5, y: 0.5 }), [tocada, setTocada] = useState(false);

  const area: Zona = quitar && limpia ? limpia : { x: 0, y: 0, ancho: foto.width, alto: foto.height };
  // con zoom 1 la foto llena el marco; con menos se ve entera y lo que falta se rellena
  const llena = Math.min(area.alto, area.ancho / RAZON), entera = Math.max(area.alto, area.ancho / RAZON);
  const minimo = llena / entera, maximo = Math.max(1, Math.min(3, (llena * RAZON) / ANCHO_MINIMO));
  const alto = llena / zoom, ancho = alto * RAZON;
  const limita = (v: number, parte: number) => (parte >= 1 ? 0.5 : Math.min(1 - parte / 2, Math.max(parte / 2, v)));
  const x = limita(centro.x, ancho / area.ancho), y = limita(centro.y, alto / area.alto);
  const corte: Corte = { x: area.x + x * area.ancho - ancho / 2, y: area.y + y * area.alto - alto / 2, ancho, alto, area };

  useEffect(() => { pintar(lienzo.current!.getContext('2d')!, foto, corte, 800 * RAZON, 800); });

  const mueve = (cx: number, cy: number) => { setTocada(true); setCentro({ x: cx, y: cy }); };
  const mover = (e: PointerEvent<HTMLCanvasElement>) => {
    const a = agarre.current;
    if (!a) return;
    const caja = e.currentTarget.getBoundingClientRect();
    mueve(a.cx - ((e.clientX - a.x) / caja.width) * (ancho / area.ancho), a.cy - ((e.clientY - a.y) / caja.height) * (alto / area.alto));
  };
  const cambio = !puesta || tocada || (quitar && !!limpia);

  return (
    <>
      <p>Arrástrala hasta que las caras queden dentro.</p>
      <canvas
        ref={lienzo} width={800 * RAZON} height={800} tabIndex={0} aria-label="Foto. Muévela con las flechas del teclado."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); agarre.current = { x: e.clientX, y: e.clientY, cx: x, cy: y }; }}
        onPointerMove={mover} onPointerUp={() => { agarre.current = null; }} onPointerCancel={() => { agarre.current = null; }}
        onKeyDown={(e) => {
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (d) { e.preventDefault(); mueve(x + d[0] * 0.02, y + d[1] * 0.02); }
        }}
      />
      <label className="rango">Alejar o acercar<input type="range" min={minimo} max={maximo} disabled={maximo - minimo < 0.02} step={0.005} value={zoom} onChange={(e) => { setTocada(true); setCentro({ x, y }); setZoom(+e.target.value); }} /></label>
      {limpia && <label className="marca"><input type="checkbox" checked={quitar} onChange={(e) => { setTocada(true); setQuitar(e.target.checked); setCentro({ x: 0.5, y: 0.5 }); setZoom(1); }} />Quitar los bordes vacíos</label>}
      {zoom < 0.98 && <p className="nota">Lo que falta se rellena con la misma foto, desenfocada.</p>}
      {ancho < 600 && <p className="aviso">Con este recorte puede verse borrosa en pantallas grandes. Acércala menos o usa una de mejor calidad.</p>}
      {puesta && <button type="button" className="texto otra-foto" onClick={otra}>Cambiar por otra foto</button>}
      <div className="acciones"><button type="button" className="boton" onClick={cancelar}>Cancelar</button><button type="button" className="boton fuerte" onClick={() => (cambio ? usar(corte) : cancelar())}>{puesta ? 'Listo' : 'Usar esta foto'}</button></div>
    </>
  );
}
