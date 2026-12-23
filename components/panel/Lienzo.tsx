'use client';

import Konva from 'konva';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Circle, Ellipse, Group, Image as KImage, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import { ANCHO, colocar, colorDeLetras, devolver, formatoDe, fuentesDe, LETRAS, logoPara, pesoDe, pintura, tamDe, type Borde, type Capa, type CapaFoto, type CapaForma, type CapaTexto, type Formato, type Hoja, type Letra, type Relleno, type TintaLogo } from '@/contenido/plantillas';
import type { Logos } from '@/contenido/logo';
import { acercar, cargarFoto, desenfocar, deUnColor, encuadre, recortar, retocar } from './foto';

/* La hoja dibujada con Konva. La misma sirve de miniatura, de mesa de trabajo y de imagen final: todo se mide en píxeles
   de 1080 de ancho y el escenario se escala al tamaño de la pantalla. Al guardar se vuelve a dibujar más grande. */

type Props = {
  p: Hoja; formato: Formato; ancho: number; logos: Logos;
  /** Sin esto es una miniatura: no se toca. */
  editar?: {
    sel: string | null; elegir: (id: string | null) => void;
    /** final: false mientras se arrastra (no va al historial). */
    cambia: (id: string, cambio: Partial<Capa>, final?: boolean, grupo?: string) => void;
    escribir: (id: string) => void;
    /** Esa foto se mueve y se agranda dentro de su marco, y no el marco. */
    dentro: (c: CapaFoto) => boolean;
    /** Dos toques en una foto: entra o sale de acomodarla en su marco. */
    recortar: (c: CapaFoto) => void;
  };
  escenario?: RefObject<Konva.Stage | null>;
};

/* ---------- fotos y letras ---------- */

const fotos = new Map<string, Promise<HTMLImageElement>>();
/** Las que ya cargaron: los gestos necesitan su tamaño al momento. */
const listas = new Map<string, HTMLImageElement>();
const medida = (i: HTMLImageElement) => ({ ancho: i.naturalWidth, alto: i.naturalHeight });
export const medidaDe = async (src: string) => medida(await pedir(src));
const pedir = (src: string) => {
  if (!fotos.has(src)) fotos.set(src, cargarFoto(src).then((i) => { listas.set(src, i); return i; }).catch((e) => { fotos.delete(src); throw e; }));
  return fotos.get(src)!;
};
export function useImagen(src: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let vivo = true;
    if (!src) return setImg(null);
    pedir(src).then((i) => vivo && setImg(i), () => vivo && setImg(null));
    return () => { vivo = false; };
  }, [src]);
  return img;
}

/** Las letras son variables del CSS (next/font les pone otro nombre). */
const familia = (l: Letra) => {
  const nombre = getComputedStyle(document.querySelector('.panel-app') ?? document.documentElement).getPropertyValue(LETRAS.find((x) => x.id === l)!.variable).trim();
  return `${nombre || 'Arial'}, ${l === 'serif' || l === 'playfair' ? 'Georgia, serif' : 'Arial, sans-serif'}`;
};
const estilo = (c: Pick<CapaTexto, 'letra' | 'peso' | 'cursiva'>) => `${c.cursiva ? 'italic ' : ''}${pesoDe(c.letra, c.peso)}`;
const FIRMA = { letra: 'titulo', peso: 700 } as const;
const letrasDe = (p: Hoja) => [...new Set([FIRMA, ...p.capas.filter((c) => c.tipo === 'texto')].map((c) => `${estilo(c)} 40px ${familia(c.letra)}`))];
/** Konva no espera a que carguen las letras: se vuelve a dibujar cuando llegan. */
function useLetras(p: Hoja) {
  const [, setListas] = useState(0), usa = letrasDe(p).join('|');
  useEffect(() => {
    let vivo = true;
    Promise.allSettled(usa.split('|').map((l) => document.fonts.load(l))).then(() => { if (vivo) { medidas.clear(); setListas((n) => n + 1); } });
    return () => { vivo = false; };
  }, [usa]);
}

const loEscrito = (c: CapaTexto) => (c.mayus ? c.texto.toLocaleUpperCase('es') : c.texto);
const letra = (c: CapaTexto, tam: number) => ({ text: loEscrito(c), fontFamily: familia(c.letra), fontStyle: estilo(c), lineHeight: c.linea, fontSize: tam, letterSpacing: c.espacio * tam, wrap: 'word' });

/** El tamaño con que cabe en su caja sin partir palabras. Sin "ajustar", el que tiene. */
const medidas = new Map<string, number>();
function tamanoQueCabe(c: CapaTexto, w: number, h: number, base: number) {
  if (!c.ajustar || !c.texto.trim()) return base;
  const clave = [loEscrito(c), w, h, base, familia(c.letra), estilo(c), c.linea, c.espacio].join('|'), ya = medidas.get(clave);
  if (ya) return ya;
  const palabras = loEscrito(c).split(/\s+/).filter(Boolean);
  let tam = base;
  for (let k = 1; k > 0.2; k -= 0.03) {
    tam = base * k;
    const alto = new Konva.Text({ ...letra(c, tam), width: w }).height(), masAncha = Math.max(...palabras.map((t) => new Konva.Text({ ...letra(c, tam), text: t }).width()));
    if (alto <= h + 1 && masAncha <= w + 1) break;
  }
  medidas.set(clave, tam);
  return tam;
}

const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${Math.min(1, Math.max(0, a))})`;
/** Las asas miden la caja de la capa, no lo que sobresale de ella (una foto acercada, el fondo de un texto). */
const conCaja = (w: number, h: number) => (n: Konva.Group | null) => {
  if (n) n.getClientRect = (o = {}) => (o.skipTransform ? { x: 0, y: 0, width: w, height: h } : (n as unknown as { _transformedRect: (r: object, top?: Konva.Node) => { x: number; y: number; width: number; height: number } })._transformedRect({ x: 0, y: 0, width: w, height: h }, o.relativeTo));
};

/* ---------- la hoja ---------- */

/** Más grande o más pequeña desde su centro, también si está girada. En un texto crece la letra. */
function escalada(c: Capa, formato: Formato, veces: number, por = { x: 0, y: 0 }): Partial<Capa> {
  const { x, y, w, h } = colocar(c, formato), k = Math.max(veces, 16 / Math.max(w, h)), a = ((c.giro ?? 0) * Math.PI) / 180, dx = (w - w * k) / 2, dy = (h - h * k) / 2;
  const va = devolver(c, x + dx * Math.cos(a) - dy * Math.sin(a) + por.x, y + dx * Math.sin(a) + dy * Math.cos(a) + por.y, w * k, h * k, formato);
  return c.tipo === 'texto' ? conLetra(c, va, formato, k) : va;
}
/** Las esquinas de un texto cambian también el tamaño de la letra. */
function conLetra(c: CapaTexto, va: Partial<Capa>, formato: Formato, k: number): Partial<CapaTexto> {
  const tam = Math.min(1200, Math.max(8, tamDe(c, formato) * k)), por = va.por ?? c.por;
  return { ...(va as Partial<CapaTexto>), ...(por?.[formato]?.tam ? { por: { ...por, [formato]: { ...por[formato], tam } } } : { tam }) };
}

type Guia = { x?: number; y?: number };

export function Lienzo({ p, formato, ancho, logos, editar, escenario }: Props) {
  const alto = formatoDe(formato).alto, k = ancho / ANCHO, tono = colorDeLetras(p);
  useLetras(p);
  const tr = useRef<Konva.Transformer>(null), capa = useRef<Konva.Layer>(null), [guias, setGuias] = useState<Guia>({});
  const sel = editar?.sel ?? null, elegida = p.capas.find((c) => c.id === sel), porDentro = !!editar && elegida?.tipo === 'foto' && editar.dentro(elegida);

  useEffect(() => {
    const t = tr.current;
    if (!t) return;
    const nodo = sel && !elegida?.fija && elegida?.tipo !== 'velo' && !porDentro ? capa.current?.findOne(`#${sel}`) : null;
    t.nodes(nodo ? [nodo] : []);
    t.getLayer()?.batchDraw();
  });

  // tocar fuera de todo quita la selección
  const alTocarFondo = (e: Konva.KonvaEventObject<Event>) => { if (e.target === e.target.getStage() || e.target.name() === 'fondo') editar?.elegir(null); };

  /** Al soltar o al cambiar el tamaño: de lo que se ve en pantalla a la medida guardada. */
  const soltar = (c: Capa, nodo: Konva.Node, final = true) => {
    const ahora = colocar(c, formato), minimo = c.tipo === 'forma' ? 2 : 20, k = nodo.scaleY(), w = Math.max(minimo, ahora.w * nodo.scaleX()), h = Math.max(minimo, ahora.h * k);
    const asa = tr.current?.getActiveAnchor() ?? '', cambio = { ...devolver(c, nodo.x(), nodo.y(), w, h, formato), giro: nodo.rotation() || undefined };
    nodo.scale({ x: 1, y: 1 });
    if (final) setGuias({});
    const img = c.tipo === 'foto' && c.src ? listas.get(c.src) : undefined;
    // los lados recortan la foto; las esquinas la agrandan entera
    if (c.tipo === 'foto' && img && /middle|center/.test(asa)) {
      const a = ((c.giro ?? 0) * Math.PI) / 180, dx = nodo.x() - ahora.x, dy = nodo.y() - ahora.y;
      return editar!.cambia(c.id, { ...cambio, ...recortar(c, medida(img), { ancho: ahora.w, alto: ahora.h }, { ancho: w, alto: h }, { x: dx * Math.cos(a) + dy * Math.sin(a), y: dy * Math.cos(a) - dx * Math.sin(a) }) }, final);
    }
    editar!.cambia(c.id, c.tipo === 'texto' && /^(top|bottom)-(left|right)$/.test(asa) ? conLetra(c, cambio, formato, k) : cambio, final);
  };
  /** Mientras se arrastra se pega al centro, a los márgenes y a las demás capas, y enseña con qué. */
  const pegar = (c: Capa, nodo: Konva.Node) => {
    if (nodo.rotation()) return;
    const { w, h } = colocar(c, formato), cerca = 9 / Math.max(k, 0.25), otras = p.capas.filter((o) => o.id !== c.id && o.tipo !== 'velo').map((o) => colocar(o, formato));
    const busca = (pos: number, largo: number, metas: number[]) => {
      let mejor: { va: number; en: number; d: number } | null = null;
      for (const m of metas) for (const parte of [0, largo / 2, largo]) { const d = Math.abs(pos + parte - m); if (d < cerca && d < (mejor?.d ?? Infinity)) mejor = { va: m - parte, en: m, d }; }
      return mejor;
    };
    const x = busca(nodo.x(), w, [ANCHO / 2, 0, 76, ANCHO - 76, ANCHO, ...otras.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])]);
    const y = busca(nodo.y(), h, [alto / 2, 0, 76, alto - 76, alto, ...otras.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])]);
    if (x) nodo.x(x.va);
    if (y) nodo.y(y.va);
    if (guias.x !== x?.en || guias.y !== y?.en) setGuias({ x: x?.en, y: y?.en });
  };

  /** Lo que cambia al agrandar "veces" una capa alrededor de un punto de la hoja, y correrla. */
  const agrandar = (c: Capa, veces: number, punto: { x: number; y: number }, por?: { x: number; y: number }): Partial<Capa> => {
    const img = c.tipo === 'foto' && c.src ? listas.get(c.src) : undefined;
    if (c.tipo !== 'foto' || !img || !editar?.dentro(c)) return escalada(c, formato, veces, por);
    const { x, y, w, h } = colocar(c, formato);
    return acercar(c, medida(img), { ancho: w, alto: h }, veces, { x: punto.x - x, y: punto.y - y }, por);
  };
  /** A cuál va un gesto: a la elegida o, si no hay, a la foto que está debajo. */
  const paraGesto = (punto: { x: number; y: number }) => {
    if (elegida) return elegida.fija || elegida.tipo === 'velo' ? null : elegida;
    return p.capas.findLast((c) => { const m = colocar(c, formato); return c.tipo === 'foto' && !!c.src && !c.fija && punto.x >= m.x && punto.x <= m.x + m.w && punto.y >= m.y && punto.y <= m.y + m.h; }) ?? null;
  };
  const alRodar = (e: Konva.KonvaEventObject<WheelEvent>) => {
    const en = capa.current?.getRelativePointerPosition(), c = en && paraGesto(en);
    if (!c || !en) return;
    e.evt.preventDefault();
    if (c.id !== sel) editar!.elegir(c.id);
    // en el panel táctil de una computadora, dos dedos llegan como rueda con Ctrl
    editar!.cambia(c.id, agrandar(c, Math.exp(-e.evt.deltaY * (e.evt.ctrlKey ? 0.01 : 0.0015)), en), true, `rueda-${c.id}`);
  };
  // dos dedos: agrandan y mueven a la vez. Va por fuera de Konva, que solo sigue un dedo
  const gesto = useRef({ paraGesto, agrandar, editar, k });
  gesto.current = { paraGesto, agrandar, editar, k };
  const tocable = !!editar;
  useEffect(() => {
    const hoja = capa.current?.getStage(), caja = hoja?.container();
    if (!tocable || !hoja || !caja) return;
    let desde: { c: Capa; largo: number; x: number; y: number } | null = null, ultimo: Partial<Capa> | null = null;
    const leer = (t: TouchList) => { const r = caja.getBoundingClientRect(), { k } = gesto.current, x = (n: number) => (t[n].clientX - r.left) / k, y = (n: number) => (t[n].clientY - r.top) / k; return { x: (x(0) + x(1)) / 2, y: (y(0) + y(1)) / 2, largo: Math.max(1, Math.hypot(x(0) - x(1), y(0) - y(1))) }; };
    const quieto = () => hoja.find((n: Konva.Node) => n.isDragging()).forEach((n) => n.stopDrag());
    const empieza = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      quieto();
      const m = leer(e.touches), c = gesto.current.paraGesto(m);
      if (!c) return;
      e.preventDefault();
      desde = { c, ...m }; ultimo = null;
      gesto.current.editar?.elegir(c.id);
    };
    const sigue = (e: TouchEvent) => {
      if (!desde || e.touches.length !== 2) return;
      e.preventDefault(); quieto();
      const m = leer(e.touches);
      ultimo = gesto.current.agrandar(desde.c, m.largo / desde.largo, desde, { x: m.x - desde.x, y: m.y - desde.y });
      gesto.current.editar?.cambia(desde.c.id, ultimo, false);
    };
    const termina = () => { if (desde && ultimo) gesto.current.editar?.cambia(desde.c.id, ultimo, true); desde = null; };
    // antes que Konva, para que el segundo dedo no empiece otro arrastre
    caja.addEventListener('touchstart', empieza, { passive: false, capture: true }); caja.addEventListener('touchmove', sigue, { passive: false, capture: true });
    caja.addEventListener('touchend', termina); caja.addEventListener('touchcancel', termina);
    return () => { caja.removeEventListener('touchstart', empieza, true); caja.removeEventListener('touchmove', sigue, true); caja.removeEventListener('touchend', termina); caja.removeEventListener('touchcancel', termina); };
  }, [tocable]);

  return (
    <Stage ref={escenario} width={ancho} height={(ancho * alto) / ANCHO} onWheel={editar && alRodar} onMouseDown={alTocarFondo} onTouchStart={alTocarFondo} listening={!!editar} style={{ touchAction: editar ? 'none' : undefined }}>
      <Layer ref={capa} scaleX={k} scaleY={k}>
        <Rect name="fondo" width={ANCHO} height={alto} fill={p.fondo} />
        {p.relleno && <Fondo r={p.relleno} fondo={p.fondo} alto={alto} />}
        {p.capas.map((c) => {
          const { x, y, w, h } = colocar(c, formato), toca = !!editar && !c.fija && c.tipo !== 'velo';
          const comun = {
            id: c.id, x, y, rotation: c.giro ?? 0, listening: toca,
            ...(toca && {
              onMouseDown: () => editar.elegir(c.id), onTap: () => editar.elegir(c.id), onDragStart: () => editar.elegir(c.id),
              // los lados se ven recortar mientras se arrastran
              onTransform: (e: Konva.KonvaEventObject<Event>) => { if (c.tipo !== 'logo' && /middle|center/.test(tr.current?.getActiveAnchor() ?? '')) soltar(c, e.currentTarget, false); },
              onTransformEnd: (e: Konva.KonvaEventObject<Event>) => soltar(c, e.currentTarget),
              ...(c.tipo === 'foto' && { onDblClick: () => editar.recortar(c), onDblTap: () => editar.recortar(c) }),
            }),
          };
          const mueve = { draggable: toca, onDragMove: toca ? (e: Konva.KonvaEventObject<Event>) => { if (e.target === e.currentTarget) pegar(c, e.target); } : undefined, onDragEnd: toca ? (e: Konva.KonvaEventObject<Event>) => { if (e.target === e.currentTarget) soltar(c, e.target); } : undefined };
          if (c.tipo === 'foto') return <Foto key={c.id} c={c} w={w} h={h} fondo={p.fondo} comun={{ ...comun, ...(toca && !editar.dentro(c) && mueve) }} editar={toca && editar.dentro(c) ? editar : undefined} hueco={!!editar} />;
          // la franja no se toca: la foto que tiene debajo se mueve también por ahí. Su fuerza se regula en Fondo
          if (c.tipo === 'velo') {
            const paradas = c.pasos.flatMap(([a, en]) => [en, rgba(p.fondo, a * (c.fuerza ?? 1))]);
            return <Rect key={c.id} {...comun} width={w} height={h} fillLinearGradientStartPoint={{ x: 0, y: h }} fillLinearGradientEndPoint={{ x: 0, y: 0 }} fillLinearGradientColorStops={paradas} />;
          }
          if (c.tipo === 'forma') return <Forma key={c.id} c={c} w={w} h={h} fondo={tono} comun={{ ...comun, ...mueve }} />;
          if (c.tipo === 'logo') { const { src, tinta } = logoPara(c, tono, logos); return <Logo key={c.id} src={src} tinta={tinta} color={pintura('texto', tono)} w={w} h={h} opacidad={c.opacidad ?? 1} comun={{ ...comun, ...mueve }} />; }
          return <Letras key={c.id} c={c} w={w} h={h} tam={tamanoQueCabe(c, w, h, tamDe(c, formato))} fondo={tono} comun={{ ...comun, ...mueve, ...(toca && { onDblClick: () => editar.escribir(c.id), onDblTap: () => editar.escribir(c.id) }) }} />;
        })}
        {porDentro && !elegida.fija && <Asas key={elegida.id} c={elegida} caja={colocar(elegida, formato)} alto={alto} k={k} cambia={editar.cambia} />}
        {editar && guias.x !== undefined && <Line points={[guias.x, 0, guias.x, alto]} stroke="#e0218a" strokeWidth={1 / k} listening={false} />}
        {editar && guias.y !== undefined && <Line points={[0, guias.y, ANCHO, guias.y]} stroke="#e0218a" strokeWidth={1 / k} listening={false} />}
        {editar && (
          <Transformer
            ref={tr} rotateEnabled={elegida?.tipo !== 'velo'} rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]} flipEnabled={false} keepRatio={elegida?.tipo !== 'forma'}
            enabledAnchors={elegida?.tipo === 'logo' ? ['top-left', 'top-right', 'bottom-left', 'bottom-right'] : undefined}
            anchorSize={16} anchorCornerRadius={2} anchorStroke="#069bd2" anchorFill="#ffffff" borderStroke="#069bd2" borderStrokeWidth={1.5} rotateAnchorOffset={26} padding={2}
            boundBoxFunc={(viejo, nuevo) => (nuevo.width < 4 || nuevo.height < 4 ? viejo : nuevo)}
          />
        )}
      </Layer>
    </Stage>
  );
}

type Comun = { id: string; x: number; y: number; rotation: number };

function Fondo({ r, fondo, alto }: { r: Relleno; fondo: string; alto: number }) {
  // de borde a borde en cualquier ángulo
  const a = (r.angulo * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), largo = (Math.abs(ANCHO * dx) + Math.abs(alto * dy)) / 2;
  return <Rect name="fondo" width={ANCHO} height={alto} fillLinearGradientStartPoint={{ x: ANCHO / 2 - dx * largo, y: alto / 2 - dy * largo }} fillLinearGradientEndPoint={{ x: ANCHO / 2 + dx * largo, y: alto / 2 + dy * largo }} fillLinearGradientColorStops={[0, fondo, 1, r.hasta]} />;
}

/** Las esquinas de una foto que se acomoda por dentro: siempre a la vista, aunque la foto sea más grande que la hoja. */
function Asas({ c, caja: { x, y, w, h }, alto, k, cambia }: { c: CapaFoto; caja: { x: number; y: number; w: number; h: number }; alto: number; k: number; cambia: NonNullable<Props['editar']>['cambia'] }) {
  const img = useImagen(c.src), grupo = useRef<Konva.Group>(null), nodos = useRef<(Konva.Circle | null)[]>([]), desde = useRef<{ c: CapaFoto; cx: number; cy: number; largo: number } | null>(null), ultimo = useRef<Partial<CapaFoto> | null>(null);
  const e = img && encuadre({ x: c.fx, y: c.fy, zoom: c.zoom }, medida(img), { ancho: w, alto: h });
  // lo que se ve de la foto: ni fuera del marco ni fuera de la hoja
  const recta = !c.giro, izq = Math.max(0, e ? e.x * w : 0, recta ? -x : 0), arr = Math.max(0, e ? e.y * h : 0, recta ? -y : 0), der = Math.min(w, e ? (e.x + e.ancho) * w : w, recta ? ANCHO - x : w), aba = Math.min(h, e ? (e.y + e.alto) * h : h, recta ? alto - y : h), aire = 13 / k;
  const puntos = [[izq + aire, arr + aire], [der - aire, arr + aire], [der - aire, aba - aire], [izq + aire, aba - aire]];
  // Konva las deja donde se soltaron; vuelven a su esquina
  useEffect(() => nodos.current.forEach((n, i) => { if (n && !n.isDragging()) n.position({ x: puntos[i][0], y: puntos[i][1] }); }));
  if (!img || !e) return null;
  const mueve = (final: boolean) => {
    const d = desde.current, en = grupo.current?.getRelativePointerPosition();
    if (!d || !en) return;
    if (!final) ultimo.current = acercar(d.c, medida(img), { ancho: w, alto: h }, Math.max(0.05, Math.hypot(en.x - d.cx, en.y - d.cy) / d.largo), { x: d.cx, y: d.cy });
    if (ultimo.current) cambia(c.id, ultimo.current, final);
  };
  return (
    <Group ref={grupo} x={x} y={y} rotation={c.giro ?? 0}>
      <Rect x={izq + 1 / k} y={arr + 1 / k} width={Math.max(1, der - izq - 2 / k)} height={Math.max(1, aba - arr - 2 / k)} stroke="#069bd2" strokeWidth={1.5 / k} dash={[7 / k, 5 / k]} listening={false} />
      {puntos.map(([px, py], i) => (
        <Circle
          key={i} ref={(n) => { nodos.current[i] = n; }} x={px} y={py} radius={8 / k} hitStrokeWidth={26 / k} fill="#ffffff" stroke="#069bd2" strokeWidth={1.5 / k} draggable
          onDragStart={() => { const cx = (e.x + e.ancho / 2) * w, cy = (e.y + e.alto / 2) * h; ultimo.current = null; desde.current = { c, cx, cy, largo: Math.max(1, Math.hypot(px - cx, py - cy)) }; }}
          onDragMove={() => mueve(false)} onDragEnd={() => mueve(true)}
        />
      ))}
    </Group>
  );
}

/** El borde va por dentro: así la capa no crece. */
const trazo = (b: Borde | undefined, fondo: string) => (b?.ancho ? { stroke: pintura(b.color, fondo), strokeWidth: b.ancho } : null);

function Forma({ c, w, h, fondo, comun }: { c: CapaForma; w: number; h: number; fondo: string; comun: Comun & object }) {
  const b = trazo(c.borde, fondo), m = (b?.strokeWidth ?? 0) / 2, pinta = { fill: pintura(c.color, fondo), ...b };
  return (
    <Group {...comun} ref={conCaja(w, h)} opacity={c.opacidad ?? 1}>
      {/* una línea fina no se podría tocar con el dedo */}
      {h < 40 && <Rect y={h / 2 - 20} width={w} height={40} />}
      {c.circulo ? <Ellipse x={w / 2} y={h / 2} radiusX={Math.max(1, w / 2 - m)} radiusY={Math.max(1, h / 2 - m)} {...pinta} /> : <Rect x={m} y={m} width={Math.max(1, w - m * 2)} height={Math.max(1, h - m * 2)} cornerRadius={((c.radio ?? 0) * Math.min(w, h)) / 2} {...pinta} />}
    </Group>
  );
}

function Letras({ c, w, h, tam, fondo, comun }: { c: CapaTexto; w: number; h: number; tam: number; fondo: string; comun: Comun & object }) {
  const comunes = { ...letra(c, tam), width: w, align: c.alinear }, b = trazo(c.contorno, fondo);
  // el largo y el alto de lo escrito: la caja entera suele tener mucho vacío
  const t = new Konva.Text(comunes), largo = Math.min(w, Math.max(...t.textArr.map((r) => r.width))), alto = t.height(), aire = tam * 0.28;
  const x = c.alinear === 'left' ? 0 : c.alinear === 'center' ? (w - largo) / 2 : w - largo, y = c.vertical === 'top' ? 0 : c.vertical === 'middle' ? (h - alto) / 2 : h - alto;
  const abraza = { x: x - aire, y: y - aire * 0.7, width: largo + aire * 2, height: alto + aire * 1.4 };
  return (
    <Group {...comun} ref={conCaja(w, h)} opacity={c.opacidad ?? 1}>
      {/* solo se toca donde hay letras: lo vacío deja pasar a lo que está debajo */}
      <Rect {...abraza} />
      {c.caja && !!c.texto.trim() && <Rect {...abraza} fill={pintura(c.caja.color, fondo)} opacity={c.caja.opacidad} cornerRadius={(c.caja.radio * Math.min(abraza.width, abraza.height)) / 2} />}
      <Text {...comunes} listening={false} height={h} verticalAlign={c.vertical} fill={pintura(c.color, fondo)} {...b} lineJoin="round" fillAfterStrokeEnabled {...(!!c.sombra && { shadowColor: '#000000', shadowOpacity: 0.25 + c.sombra * 0.65, shadowBlur: 6 + c.sombra * 30, shadowOffsetY: 2 + c.sombra * 8 })} />
    </Group>
  );
}

/** La foto dentro de su marco. Al arrastrarla se mueve ella o el marco, según lo que se elija. */
function Foto({ c, w, h, fondo, comun, editar, hueco }: { c: CapaFoto; w: number; h: number; fondo: string; comun: Comun & object; editar: Props['editar']; hueco: boolean }) {
  const img = useImagen(c.src), brillo = useDeferredValue(c.brillo ?? 0), contraste = useDeferredValue(c.contraste ?? 0), borroso = useDeferredValue(c.desenfoque ?? 0), gris = !!c.gris;
  const luz = useMemo(() => (img && (brillo || contraste || gris) ? retocar(img, brillo, contraste, gris) : img), [img, brillo, contraste, gris]);
  const vista = useMemo(() => (luz && borroso ? desenfocar(luz, borroso) : luz), [luz, borroso]);
  const e = img && encuadre({ x: c.fx, y: c.fy, zoom: c.zoom }, { ancho: img.naturalWidth, alto: img.naturalHeight }, { ancho: w, alto: h });
  const iw = e ? e.ancho * w : 0, ih = e ? e.alto * h : 0, radio = ((c.radio ?? 0) * Math.min(w, h)) / 2, b = trazo(c.borde, fondo), m = (b?.strokeWidth ?? 0) / 2;
  const mover = (n: Konva.Node, final: boolean) => {
    // llenando el marco no deja huecos; más pequeña, no se sale de él
    const x = Math.min(Math.max(0, w - iw), Math.max(Math.min(0, w - iw), n.x())), yy = Math.min(Math.max(0, h - ih), Math.max(Math.min(0, h - ih), n.y()));
    n.position({ x, y: yy });
    editar!.cambia(c.id, { fx: Math.abs(iw - w) > 1 ? x / (w - iw) : c.fx, fy: Math.abs(ih - h) > 1 ? yy / (h - ih) : c.fy }, final);
  };
  return (
    <Group {...comun} ref={conCaja(w, h)} opacity={c.opacidad ?? 1}>
      <Group clipFunc={(g) => { g.beginPath(); g.roundRect(0, 0, w, h, radio); }}>
        {/* para poder tocarla también donde la foto no llega */}
        <Rect width={w} height={h} fill={hueco && !img ? 'rgba(128,128,128,.35)' : 'rgba(0,0,0,0)'} />
        {vista && e && (
          <KImage
            image={vista} x={e.x * w} y={e.y * h} width={iw} height={ih}
            draggable={!!editar}
            onDragMove={editar && ((ev) => mover(ev.target, false))} onDragEnd={editar && ((ev) => mover(ev.target, true))}
          />
        )}
        {!!c.tinte && img && <Rect width={w} height={h} fill={fondo} opacity={c.tinte} listening={false} />}
      </Group>
      {b && <Rect x={m} y={m} width={Math.max(1, w - m * 2)} height={Math.max(1, h - m * 2)} cornerRadius={Math.max(0, radio - m)} {...b} listening={false} />}
    </Group>
  );
}

function Logo({ src, tinta, color, opacidad, comun, w, h }: { src: string; tinta: TintaLogo; color: string; opacidad: number; comun: Comun & object; w: number; h: number }) {
  const img = useImagen(src), vista = useMemo(() => (img && (tinta === 'blanco' || tinta === 'negro') ? deUnColor(img, tinta === 'blanco' ? '#ffffff' : '#141518') : img), [img, tinta]);
  // el logo no se deforma: cabe en su caja, pegado abajo a la derecha
  const k = img ? Math.min(w / img.naturalWidth, h / img.naturalHeight) : 0, iw = (img?.naturalWidth ?? 0) * k, ih = (img?.naturalHeight ?? 0) * k, tam = w * 0.24;
  return (
    <Group {...comun} ref={conCaja(w, h)} opacity={opacidad}>
      <Rect width={w} height={h} />
      {tinta === 'letras'
        ? <Text x={-w * 0.4} width={w * 1.4} height={h} text={'Oasis de\nBendición II'} fontFamily={familia(FIRMA.letra)} fontStyle="700" fontSize={tam} lineHeight={0.98} letterSpacing={-0.035 * tam} fill={color} align="right" verticalAlign="bottom" />
        : vista && <KImage image={vista} x={w - iw} y={h - ih} width={iw} height={ih} />}
    </Group>
  );
}

/** Espera las letras y las fotos: así la imagen nunca sale a medias. */
export async function listaPara(p: Hoja, logos: Logos) {
  await Promise.all([...letrasDe(p).map((l) => document.fonts.load(l).catch(() => {})), ...fuentesDe(p).map(pedir), ...p.capas.flatMap((c) => (c.tipo === 'logo' ? [logoPara(c, colorDeLetras(p), logos).src] : [])).map((l) => pedir(l).catch(() => {}))]);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/** La imagen final, del tamaño que pide cada uso. */
export async function imagenDe(stage: Konva.Stage, formato: Formato, tipo: 'jpg' | 'png') {
  const pixeles = formatoDe(formato).salida[0] / stage.width();
  if (tipo === 'png') return stage.toBlob({ mimeType: 'image/png', pixelRatio: pixeles }) as Promise<Blob>;
  for (const calidad of [0.92, 0.86, 0.78]) {
    const b = (await stage.toBlob({ mimeType: 'image/jpeg', quality: calidad, pixelRatio: pixeles })) as Blob;
    if (b.size < 7 * 1024 * 1024) return b;
  }
  throw new Error('La imagen salió muy pesada. Prueba con otra foto.');
}
