'use client';

import { useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { tonos, type Diseno } from '@/contenido/diseno';
import './pieza.css';
import { ajustar, encuadre, marcoDe, pintura, veloDe } from './lienzo';

type Props = {
  d: Diseno; historia: boolean; foto: HTMLImageElement | null; logo: string;
  /** Con esto se puede escribir y mover la foto; sin esto es una miniatura. */
  cambia?: (p: Partial<Diseno>) => void;
  cabe?: (si: boolean) => void;
  hoja?: (e: HTMLDivElement | null) => void;
};

/** El diseño. Todo se mide según el ancho de la hoja: la miniatura, la pantalla y la imagen final son iguales. */
export function Pieza({ d, historia, foto, logo, cambia, cabe, hoja }: Props) {
  const raiz = useRef<HTMLDivElement>(null), t = tonos(d.color), velo = veloDe(d.estilo, t.claro, historia), marco = marcoDe(d.estilo, historia);
  const mide = () => { if (raiz.current?.clientWidth) { const si = ajustar(raiz.current, d.estilo, historia); cabe?.(si); } };
  useLayoutEffect(mide);
  // con la letra de reserva los renglones miden otra cosa
  useEffect(() => { document.fonts.addEventListener('loadingdone', mide); return () => document.fonts.removeEventListener('loadingdone', mide); });

  const texto = (clase: string, nombre: string, valor: string, pon: (v: string) => void, guia = '') => <Escrito clase={clase} nombre={nombre} valor={valor} pon={cambia && pon} guia={guia} />;
  const titulo = texto('pz-ti', 'Título', d.titulo, (v) => cambia!({ titulo: v }), 'Escribe el título');
  const pie = (
    <div className="pz-pie">
      {texto('pz-de', 'Detalle', d.detalle, (v) => cambia!({ detalle: v }), 'Hora, lugar o cita')}
      {t.conLogo ? <img className="pz-logo" src={logo} alt="" draggable={false} /> : <div className="pz-logo letra" data-letras="">{'Oasis de\nBendición II'}</div>}
    </div>
  );
  return (
    <div ref={(e) => { raiz.current = e; hoja?.(e); }} className={`pieza p-${d.estilo}${historia ? ' historia' : ''}`} style={{ '--c': d.color, '--t': t.texto, '--a': t.acento, aspectRatio: historia ? '9/16' : '4/5' } as CSSProperties}>
      {marco && <FotoPieza d={d} foto={foto} marco={marco} historia={historia} cambia={cambia} />}
      {velo && <div className="pz-velo" style={{ top: `${velo.arriba * 100}%`, height: `${velo.alto * 100}%`, background: pintura(velo, d.color) }} />}
      {d.estilo === 'fecha' && d.fecha && (
        <>
          {texto('pz-dia', 'Día y mes', d.fecha.dia, (v) => cambia!({ fecha: { ...d.fecha!, dia: v.slice(0, 40) } }), 'día y mes')}
          {texto('pz-num', 'Número del día', d.fecha.numero, (v) => cambia!({ fecha: { ...d.fecha!, numero: v.replace(/\D/g, '').slice(0, 2) } }), '1')}
        </>
      )}
      {d.estilo !== 'foto' && <div className="pz-caja">{titulo}{pie}</div>}
    </div>
  );
}

function Escrito({ clase, nombre, valor, pon, guia }: { clase: string; nombre: string; valor: string; pon?: (v: string) => void; guia: string }) {
  const e = useRef<HTMLDivElement>(null);
  // solo si cambió desde fuera: reescribirlo mientras se teclea movería el cursor
  useLayoutEffect(() => { if (e.current && leer(e.current) !== valor) e.current.textContent = valor; }, [valor]);
  return (
    <div
      ref={e} className={clase} data-letras=""
      {...(pon && {
        contentEditable: 'plaintext-only', suppressContentEditableWarning: true, role: 'textbox', 'aria-label': nombre, 'aria-multiline': true, spellCheck: true, 'data-guia': guia,
        onInput: () => { const v = leer(e.current!); if (!v) e.current!.textContent = ''; pon(v); },
      })}
    />
  );
}
/** El navegador puede dejar un salto de línea de más al final. */
const leer = (e: HTMLElement) => e.innerText.replace(/\r/g, '').replace(/\n$/, '').replace(/^\n+$/, '');

function FotoPieza({ d, foto, marco, historia, cambia }: Pick<Props, 'd' | 'foto' | 'historia' | 'cambia'> & { marco: NonNullable<ReturnType<typeof marcoDe>> }) {
  const agarre = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const e = foto && encuadre(d, { ancho: foto.naturalWidth, alto: foto.naturalHeight }, { ancho: marco.ancho, alto: marco.alto * (historia ? 16 / 9 : 5 / 4) });
  const en = (v: number) => Math.min(1, Math.max(0, v));
  // lo que sobra de la foto fuera del marco es lo que se puede mover
  const mueve = (px: number, py: number, desde = d) => e && cambia!({ x: e.ancho > 1.001 ? en(desde.x - px / (e.ancho - 1)) : desde.x, y: e.alto > 1.001 ? en(desde.y - py / (e.alto - 1)) : desde.y });
  return (
    <div
      className="pz-foto" style={{ left: `${marco.x * 100}%`, top: `${marco.y * 100}%`, width: `${marco.ancho * 100}%`, height: `${marco.alto * 100}%` }}
      {...(cambia && e && {
        tabIndex: 0, role: 'img', 'aria-label': 'Foto. Muévela con las flechas del teclado.',
        onPointerDown: (p: PointerEvent<HTMLDivElement>) => { p.currentTarget.setPointerCapture(p.pointerId); agarre.current = { x: p.clientX, y: p.clientY, dx: d.x, dy: d.y }; },
        onPointerMove: (p: PointerEvent<HTMLDivElement>) => {
          const a = agarre.current;
          if (!a) return;
          const r = p.currentTarget.getBoundingClientRect();
          mueve((p.clientX - a.x) / r.width, (p.clientY - a.y) / r.height, { ...d, x: a.dx, y: a.dy });
        },
        onPointerUp: () => { agarre.current = null; }, onPointerCancel: () => { agarre.current = null; },
        onKeyDown: (k: KeyboardEvent) => {
          const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k.key];
          if (f) { k.preventDefault(); mueve(f[0] * 0.02, f[1] * 0.02); }
        },
      })}
    >
      {foto && e && <img src={foto.src} crossOrigin="anonymous" alt="" draggable={false} style={{ left: `${e.x * 100}%`, top: `${e.y * 100}%`, width: `${e.ancho * 100}%`, height: `${e.alto * 100}%` }} />}
    </div>
  );
}
