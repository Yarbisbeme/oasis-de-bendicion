'use client';

import qrcode from 'qrcode-generator';
import { useId, useMemo, useState } from 'react';

/**
 * El código QR de los volantes: el general, o el de una actividad para saber qué volante funcionó.
 * Se ve aquí y se descarga como imagen para ponerlo en el diseño.
 */
export function QrVolante({ base, actividades }: { base: string; actividades: { nombre: string; slug: string }[] }) {
  const [cual, setCual] = useState(''), [copiado, setCopiado] = useState(false), id = useId();
  const enlace = cual ? `${base}/${cual}` : base;
  const { lado, camino } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(enlace);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { lado: n + 8, camino: d };
  }, [enlace]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${camino}" fill="#000"/></svg>`;

  const descargar = async () => {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = 1200;
    const c = lienzo.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, 1200, 1200);
    const a = document.createElement('a');
    a.href = lienzo.toDataURL('image/png');
    a.download = `qr-volante-${cual || 'oasis'}.png`;
    a.click();
  };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(enlace); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch {}
  };

  return (
    <>
      {actividades.length > 0 && (
        <div className="campo">
          <label htmlFor={id}>Para qué volante</label>
          <select id={id} value={cual} onChange={(e) => setCual(e.target.value)}>
            <option value="">El general de la iglesia</option>
            {actividades.map((a) => <option key={a.slug} value={a.slug}>{a.nombre}</option>)}
          </select>
        </div>
      )}
      <div className="qr-volante">
        <svg viewBox={`0 0 ${lado} ${lado}`} shapeRendering="crispEdges" role="img" aria-label={`Código QR de ${enlace}`}>
          <rect width="100%" height="100%" fill="#fff" />
          <path d={camino} fill="#000" />
        </svg>
        <div>
          <p className="enlace">{enlace.replace(/^https:\/\//, '')}</p>
          <div className="acciones-qr">
            <button type="button" className="boton fuerte" onClick={descargar}>Descargar el QR</button>
            <button type="button" className="boton" onClick={copiar} aria-live="polite">{copiado ? 'Copiado' : 'Copiar el enlace'}</button>
          </div>
        </div>
      </div>
    </>
  );
}
