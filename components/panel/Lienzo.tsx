'use client';

import Konva from 'konva';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Ellipse, Group, Image as KImage, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import { ANCHO, colocar, colorDeLetras, conLogo, devolver, formatoDe, fotoDelFondo, fuentesDe, LETRAS, pesoDe, pintura, tamDe, type Borde, type Capa, type CapaFoto, type CapaForma, type CapaTexto, type Formato, type Hoja, type Letra, type Relleno, type VersionLogo } from '@/contenido/plantillas';
import { cargarFoto, desenfocar, deUnColor, encuadre, retocar } from './foto';

/* La hoja dibujada con Konva. La misma sirve de miniatura, de mesa de trabajo y de imagen final: todo se mide en píxeles
   de 1080 de ancho y el escenario se escala al tamaño de la pantalla. Al guardar se vuelve a dibujar más grande. */

type Props = {
  p: Hoja; formato: Formato; ancho: number; logo: string;
  /** Sin esto es una miniatura: no se toca. */
  editar?: {
    sel: string | null; elegir: (id: string | null) => void;
    /** final: false mientras se arrastra (no va al historial). */
    cambia: (id: string, cambio: Partial<Capa>, final?: boolean) => void;
    escribir: (id: string) => void;
    /** Al arrastrar esa foto se mueve ella dentro de su marco, y no el marco. */
    dentro: (c: CapaFoto) => boolean;
  };
  escenario?: RefObject<Konva.Stage | null>;
};

/* ---------- fotos y letras ---------- */

const fotos = new Map<string, Promise<HTMLImageElement>>();
const pedir = (src: string) => {
  if (!fotos.has(src)) fotos.set(src, cargarFoto(src).catch((e) => { fotos.delete(src); throw e; }));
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

type Guia = { x?: number; y?: number };

export function Lienzo({ p, formato, ancho, logo, editar, escenario }: Props) {
  const alto = formatoDe(formato).alto, k = ancho / ANCHO, tono = colorDeLetras(p);
  useLetras(p);
  const tr = useRef<Konva.Transformer>(null), capa = useRef<Konva.Layer>(null), [guias, setGuias] = useState<Guia>({});
  const sel = editar?.sel ?? null, elegida = p.capas.find((c) => c.id === sel);

  useEffect(() => {
    const t = tr.current;
    if (!t) return;
    const nodo = sel && !elegida?.fija ? capa.current?.findOne(`#${sel}`) : null;
    t.nodes(nodo ? [nodo] : []);
    t.getLayer()?.batchDraw();
  });

  // tocar fuera de todo quita la selección
  const alTocarFondo = (e: Konva.KonvaEventObject<Event>) => { if (e.target === e.target.getStage() || e.target.name() === 'fondo') editar?.elegir(null); };

  /** Al soltar o al cambiar el tamaño: de lo que se ve en pantalla a la medida guardada. */
  const soltar = (c: Capa, nodo: Konva.Node) => {
    const ahora = colocar(c, formato), w = Math.max(c.tipo === 'forma' ? 2 : 20, ahora.w * nodo.scaleX()), h = Math.max(c.tipo === 'forma' ? 2 : 20, ahora.h * nodo.scaleY());
    nodo.scale({ x: 1, y: 1 });
    setGuias({});
    editar!.cambia(c.id, { ...devolver(c, nodo.x(), nodo.y(), w, h, formato), giro: nodo.rotation() || undefined });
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

  return (
    <Stage ref={escenario} width={ancho} height={(ancho * alto) / ANCHO} onMouseDown={alTocarFondo} onTouchStart={alTocarFondo} listening={!!editar} style={{ touchAction: editar ? 'none' : undefined }}>
      <Layer ref={capa} scaleX={k} scaleY={k}>
        <Rect name="fondo" width={ANCHO} height={alto} fill={p.fondo} />
        {p.relleno && <Fondo r={p.relleno} src={fotoDelFondo(p)} fondo={p.fondo} alto={alto} />}
        {p.capas.map((c) => {
          const { x, y, w, h } = colocar(c, formato), toca = !!editar && !c.fija;
          const comun = {
            id: c.id, x, y, rotation: c.giro ?? 0, listening: toca,
            ...(toca && {
              onMouseDown: () => editar.elegir(c.id), onTap: () => editar.elegir(c.id), onDragStart: () => editar.elegir(c.id),
              onTransformEnd: (e: Konva.KonvaEventObject<Event>) => soltar(c, e.currentTarget),
            }),
          };
          const mueve = { draggable: toca, onDragMove: toca ? (e: Konva.KonvaEventObject<Event>) => { if (e.target === e.currentTarget) pegar(c, e.target); } : undefined, onDragEnd: toca ? (e: Konva.KonvaEventObject<Event>) => { if (e.target === e.currentTarget) soltar(c, e.target); } : undefined };
          if (c.tipo === 'foto') return <Foto key={c.id} c={c} w={w} h={h} fondo={p.fondo} comun={{ ...comun, ...(toca && !editar.dentro(c) && mueve) }} editar={toca && editar.dentro(c) ? editar : undefined} hueco={!!editar} />;
          if (c.tipo === 'velo') {
            const paradas = c.pasos.flatMap(([a, en]) => [en, rgba(p.fondo, a * (c.fuerza ?? 1))]);
            return <Rect key={c.id} {...comun} width={w} height={h} fillLinearGradientStartPoint={{ x: 0, y: h }} fillLinearGradientEndPoint={{ x: 0, y: 0 }} fillLinearGradientColorStops={paradas} />;
          }
          if (c.tipo === 'forma') return <Forma key={c.id} c={c} w={w} h={h} fondo={tono} comun={{ ...comun, ...mueve }} />;
          if (c.tipo === 'logo') return <Logo key={c.id} src={logo} version={c.version ?? (conLogo(p.fondo) ? 'color' : 'letras')} color={pintura('texto', tono)} w={w} h={h} opacidad={c.opacidad ?? 1} comun={{ ...comun, ...mueve }} />;
          return <Letras key={c.id} c={c} w={w} h={h} tam={tamanoQueCabe(c, w, h, tamDe(c, formato))} fondo={tono} comun={{ ...comun, ...mueve, ...(toca && { onDblClick: () => editar.escribir(c.id), onDblTap: () => editar.escribir(c.id) }) }} />;
        })}
        {editar && guias.x !== undefined && <Line points={[guias.x, 0, guias.x, alto]} stroke="#e0218a" strokeWidth={1 / k} listening={false} />}
        {editar && guias.y !== undefined && <Line points={[0, guias.y, ANCHO, guias.y]} stroke="#e0218a" strokeWidth={1 / k} listening={false} />}
        {editar && (
          <Transformer
            ref={tr} rotateEnabled={elegida?.tipo !== 'velo'} rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]} flipEnabled={false} keepRatio={elegida?.tipo === 'logo'}
            enabledAnchors={elegida?.tipo === 'logo' ? ['top-left', 'top-right', 'bottom-left', 'bottom-right'] : elegida?.tipo === 'texto' ? ['middle-left', 'middle-right', 'top-center', 'bottom-center'] : undefined}
            anchorSize={16} anchorCornerRadius={2} anchorStroke="#069bd2" anchorFill="#ffffff" borderStroke="#069bd2" borderStrokeWidth={1.5} rotateAnchorOffset={26} padding={2}
            boundBoxFunc={(viejo, nuevo) => (nuevo.width < 4 || nuevo.height < 4 ? viejo : nuevo)}
          />
        )}
      </Layer>
    </Stage>
  );
}

type Comun = { id: string; x: number; y: number; rotation: number };

function Fondo({ r, src, fondo, alto }: { r: Relleno; src: string | null; fondo: string; alto: number }) {
  const img = useImagen(src), cuanto = useDeferredValue(r.tipo === 'foto' ? r.desenfoque : 0), borrosa = useMemo(() => (img && desenfocar(img, cuanto)), [img, cuanto]);
  if (r.tipo === 'degradado') {
    // de borde a borde en cualquier ángulo
    const a = (r.angulo * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), largo = (Math.abs(ANCHO * dx) + Math.abs(alto * dy)) / 2;
    return <Rect name="fondo" width={ANCHO} height={alto} fillLinearGradientStartPoint={{ x: ANCHO / 2 - dx * largo, y: alto / 2 - dy * largo }} fillLinearGradientEndPoint={{ x: ANCHO / 2 + dx * largo, y: alto / 2 + dy * largo }} fillLinearGradientColorStops={[0, fondo, 1, r.hasta]} />;
  }
  if (!borrosa) return null;
  const e = encuadre({ x: 0.5, y: 0.5, zoom: 1.06 }, { ancho: borrosa.width, alto: borrosa.height }, { ancho: ANCHO, alto });
  return (
    <>
      <KImage name="fondo" image={borrosa} x={e.x * ANCHO} y={e.y * alto} width={e.ancho * ANCHO} height={e.alto * alto} />
      <Rect name="fondo" width={ANCHO} height={alto} fill={fondo} opacity={r.tinte} />
    </>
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
  const img = useImagen(c.src), brillo = useDeferredValue(c.brillo ?? 0), contraste = useDeferredValue(c.contraste ?? 0), gris = !!c.gris;
  const vista = useMemo(() => (img && (brillo || contraste || gris) ? retocar(img, brillo, contraste, gris) : img), [img, brillo, contraste, gris]);
  const e = img && encuadre({ x: c.fx, y: c.fy, zoom: c.zoom }, { ancho: img.naturalWidth, alto: img.naturalHeight }, { ancho: w, alto: h });
  const iw = e ? e.ancho * w : 0, ih = e ? e.alto * h : 0, radio = ((c.radio ?? 0) * Math.min(w, h)) / 2, b = trazo(c.borde, fondo), m = (b?.strokeWidth ?? 0) / 2;
  const mover = (n: Konva.Node, final: boolean) => {
    // si la foto no llena el marco se queda en el centro
    const x = iw < w ? (w - iw) / 2 : Math.min(0, Math.max(w - iw, n.x())), yy = ih < h ? (h - ih) / 2 : Math.min(0, Math.max(h - ih, n.y()));
    n.position({ x, y: yy });
    editar!.cambia(c.id, { fx: iw > w + 1 ? x / (w - iw) : c.fx, fy: ih > h + 1 ? yy / (h - ih) : c.fy }, final);
  };
  return (
    <Group {...comun} ref={conCaja(w, h)} opacity={c.opacidad ?? 1}>
      <Group clipFunc={(g) => { g.beginPath(); g.roundRect(0, 0, w, h, radio); }}>
        {/* para poder tocarla también donde la foto no llega */}
        <Rect width={w} height={h} fill={hueco && !img ? 'rgba(128,128,128,.35)' : 'rgba(0,0,0,0)'} />
        {vista && e && (
          <KImage
            image={vista} x={e.x * w} y={e.y * h} width={iw} height={ih}
            draggable={!!editar && editar.sel === c.id}
            onDragMove={editar && ((ev) => mover(ev.target, false))} onDragEnd={editar && ((ev) => mover(ev.target, true))}
          />
        )}
        {!!c.tinte && img && <Rect width={w} height={h} fill={fondo} opacity={c.tinte} listening={false} />}
      </Group>
      {b && <Rect x={m} y={m} width={Math.max(1, w - m * 2)} height={Math.max(1, h - m * 2)} cornerRadius={Math.max(0, radio - m)} {...b} listening={false} />}
    </Group>
  );
}

function Logo({ src, version, color, opacidad, comun, w, h }: { src: string; version: VersionLogo; color: string; opacidad: number; comun: Comun & object; w: number; h: number }) {
  const img = useImagen(src), vista = useMemo(() => (img && (version === 'blanco' || version === 'negro') ? deUnColor(img, version === 'blanco' ? '#ffffff' : '#141518') : img), [img, version]);
  // el logo no se deforma: cabe en su caja, pegado abajo a la derecha
  const k = img ? Math.min(w / img.naturalWidth, h / img.naturalHeight) : 0, iw = (img?.naturalWidth ?? 0) * k, ih = (img?.naturalHeight ?? 0) * k, tam = w * 0.24;
  return (
    <Group {...comun} ref={conCaja(w, h)} opacity={opacidad}>
      <Rect width={w} height={h} />
      {version === 'letras'
        ? <Text x={-w * 0.4} width={w * 1.4} height={h} text={'Oasis de\nBendición II'} fontFamily={familia(FIRMA.letra)} fontStyle="700" fontSize={tam} lineHeight={0.98} letterSpacing={-0.035 * tam} fill={color} align="right" verticalAlign="bottom" />
        : vista && <KImage image={vista} x={w - iw} y={h - ih} width={iw} height={ih} />}
    </Group>
  );
}

/** Espera las letras y las fotos: así la imagen nunca sale a medias. */
export async function listaPara(p: Hoja, logo: string) {
  await Promise.all([...letrasDe(p).map((l) => document.fonts.load(l).catch(() => {})), ...fuentesDe(p).map(pedir), pedir(logo).catch(() => {})]);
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
