'use client';

import Konva from 'konva';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Group, Image as KImage, Layer, Rect, Stage, Text, Transformer } from 'react-konva';
import { ANCHO, colocar, conLogo, devolver, formatoDe, fotosDe, pintura, tamDe, type Capa, type CapaFoto, type CapaTexto, type Formato, type Hoja } from '@/contenido/plantillas';
import { cargarFoto, encuadre } from './foto';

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

/** Las letras de la web (next/font les pone otro nombre). Konva no espera a que carguen: se vuelve a dibujar cuando llegan. */
export function useLetras() {
  const [letras, setLetras] = useState({ titulo: 'Arial, sans-serif', serif: 'Georgia, serif', listas: 0 });
  useEffect(() => {
    const s = getComputedStyle(document.documentElement);
    const titulo = `${s.getPropertyValue('--letra-titulo').trim() || 'Arial'}, Arial, sans-serif`, serif = `${s.getPropertyValue('--letra-versiculo').trim() || 'Georgia'}, Georgia, serif`;
    setLetras((l) => ({ ...l, titulo, serif }));
    const pedir = ['400', '500', '600', '700', '800'].map((p) => document.fonts.load(`${p} 40px ${titulo}`)).concat(document.fonts.load(`italic 400 40px ${serif}`), document.fonts.load(`400 40px ${serif}`));
    Promise.allSettled(pedir).then(() => { medidas.clear(); setLetras((l) => ({ ...l, listas: l.listas + 1 })); });
  }, []);
  return letras;
}
type Letras = ReturnType<typeof useLetras>;

const familia = (c: CapaTexto, l: Letras) => (c.letra === 'serif' ? l.serif : l.titulo);
const estilo = (c: CapaTexto) => `${c.cursiva ? 'italic ' : ''}${c.peso}`;

/** El tamaño con que cabe en su caja sin partir palabras. Sin "ajustar", el que tiene. */
const medidas = new Map<string, number>();
function tamanoQueCabe(c: CapaTexto, w: number, h: number, base0: number, l: Letras) {
  if (!c.ajustar || !c.texto.trim()) return base0;
  const clave = [c.texto, w, h, base0, c.letra, c.peso, c.cursiva, c.linea, c.espacio, l.titulo, l.serif].join('|');
  const ya = medidas.get(clave);
  if (ya) return ya;
  const base = { fontFamily: familia(c, l), fontStyle: estilo(c), lineHeight: c.linea };
  const palabras = c.texto.split(/\s+/).filter(Boolean);
  let tam = base0;
  for (let k = 1; k > 0.2; k -= 0.03) {
    tam = base0 * k;
    const alto = new Konva.Text({ ...base, text: c.texto, width: w, fontSize: tam, letterSpacing: c.espacio * tam, wrap: 'word' }).height();
    const masAncha = Math.max(...palabras.map((p) => new Konva.Text({ ...base, text: p, fontSize: tam, letterSpacing: c.espacio * tam }).width()));
    if (alto <= h + 1 && masAncha <= w + 1) break;
  }
  medidas.set(clave, tam);
  return tam;
}

const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

/* ---------- la hoja ---------- */

export function Lienzo({ p, formato, ancho, logo, editar, escenario }: Props) {
  const alto = formatoDe(formato).alto, k = ancho / ANCHO, letras = useLetras();
  const tr = useRef<Konva.Transformer>(null), capa = useRef<Konva.Layer>(null);
  const sel = editar?.sel ?? null, elegida = p.capas.find((c) => c.id === sel);

  useEffect(() => {
    const t = tr.current;
    if (!t) return;
    const nodo = sel ? capa.current?.findOne(`#${sel}`) : null;
    t.nodes(nodo ? [nodo] : []);
    t.getLayer()?.batchDraw();
  });

  // tocar fuera de todo quita la selección
  const alTocarFondo = (e: Konva.KonvaEventObject<Event>) => { if (e.target === e.target.getStage() || e.target.id() === 'fondo') editar?.elegir(null); };

  /** Al soltar o al cambiar el tamaño: de lo que se ve en pantalla a la medida guardada. */
  const soltar = (c: Capa, nodo: Konva.Node) => {
    const ahora = colocar(c, formato), w = Math.max(20, ahora.w * nodo.scaleX()), h = Math.max(20, ahora.h * nodo.scaleY());
    nodo.scale({ x: 1, y: 1 });
    editar!.cambia(c.id, { ...devolver(c, nodo.x(), nodo.y(), w, h, formato), giro: nodo.rotation() || undefined });
  };

  return (
    <Stage ref={escenario} width={ancho} height={(ancho * alto) / ANCHO} onMouseDown={alTocarFondo} onTouchStart={alTocarFondo} listening={!!editar} style={{ touchAction: editar ? 'none' : undefined }}>
      <Layer ref={capa} scaleX={k} scaleY={k}>
        <Rect id="fondo" x={0} y={0} width={ANCHO} height={alto} fill={p.fondo} />
        {p.capas.map((c) => {
          const { x, y, w, h } = colocar(c, formato);
          const comun = {
            id: c.id, x, y, rotation: c.giro ?? 0,
            ...(editar && {
              onMouseDown: () => editar.elegir(c.id), onTap: () => editar.elegir(c.id), onDragStart: () => editar.elegir(c.id),
              onTransformEnd: (e: Konva.KonvaEventObject<Event>) => soltar(c, e.target),
            }),
          };
          if (c.tipo === 'foto') return <Foto key={c.id} c={c} w={w} h={h} comun={comun} editar={editar} />;
          if (c.tipo === 'velo') {
            const paradas = c.pasos.flatMap(([a, en]) => [en, rgba(p.fondo, a)]);
            return <Rect key={c.id} {...comun} width={w} height={h} fillLinearGradientStartPoint={{ x: 0, y: h }} fillLinearGradientEndPoint={{ x: 0, y: 0 }} fillLinearGradientColorStops={paradas} />;
          }
          if (c.tipo === 'forma') return <Rect key={c.id} {...comun} width={w} height={h} fill={pintura(c.color, p.fondo)} draggable={!!editar} onDragEnd={editar && ((e) => soltar(c, e.target))} />;
          if (c.tipo === 'logo') {
            return conLogo(p.fondo)
              ? <Logo key={c.id} src={logo} comun={comun} w={w} h={h} draggable={!!editar} soltar={editar && ((n) => soltar(c, n))} />
              : <Text key={c.id} {...comun} width={w} height={h} text={'Oasis de\nBendición II'} fontFamily={letras.titulo} fontStyle="700" fontSize={w * 0.31} lineHeight={0.98} letterSpacing={-0.035 * w * 0.31} fill={pintura('texto', p.fondo)} align="right" verticalAlign="bottom" draggable={!!editar} onDragEnd={editar && ((e) => soltar(c, e.target))} />;
          }
          const tam = tamanoQueCabe(c, w, h, tamDe(c, formato), letras);
          return (
            <Text
              key={c.id} {...comun} width={w} height={h} text={c.texto} fontFamily={familia(c, letras)} fontStyle={estilo(c)} fontSize={tam} lineHeight={c.linea}
              letterSpacing={c.espacio * tam} fill={pintura(c.color, p.fondo)} align={c.alinear} verticalAlign={c.vertical} wrap="word"
              draggable={!!editar} onDragEnd={editar && ((e) => soltar(c, e.target))} onDblClick={editar && (() => editar.escribir(c.id))} onDblTap={editar && (() => editar.escribir(c.id))}
            />
          );
        })}
        {editar && (
          <Transformer
            ref={tr} rotateEnabled={elegida?.tipo === 'texto' || elegida?.tipo === 'logo'} flipEnabled={false} keepRatio={elegida?.tipo === 'logo'}
            enabledAnchors={elegida?.tipo === 'logo' ? ['top-left', 'top-right', 'bottom-left', 'bottom-right'] : elegida?.tipo === 'texto' ? ['middle-left', 'middle-right', 'top-center', 'bottom-center'] : undefined}
            anchorSize={16} anchorCornerRadius={2} anchorStroke="#069bd2" anchorFill="#ffffff" borderStroke="#069bd2" borderStrokeWidth={1.5} rotateAnchorOffset={26} padding={2}
            boundBoxFunc={(viejo, nuevo) => (nuevo.width < 20 || nuevo.height < 20 ? viejo : nuevo)}
          />
        )}
      </Layer>
    </Stage>
  );
}

type Comun = { id: string; x: number; y: number; rotation: number };

/** La foto llena su marco. Al arrastrarla se mueve dentro de él; el marco cambia con las asas. */
function Foto({ c, w, h, comun, editar }: { c: CapaFoto; w: number; h: number; comun: Comun & object; editar: Props['editar'] }) {
  const img = useImagen(c.src);
  const e = img && encuadre({ x: c.fx, y: c.fy, zoom: c.zoom }, { ancho: img.naturalWidth, alto: img.naturalHeight }, { ancho: w, alto: h });
  const iw = e ? e.ancho * w : 0, ih = e ? e.alto * h : 0;
  const mover = (n: Konva.Node, final: boolean) => {
    // si la foto no llena el marco se queda en el centro
    const x = iw < w ? (w - iw) / 2 : Math.min(0, Math.max(w - iw, n.x())), yy = ih < h ? (h - ih) / 2 : Math.min(0, Math.max(h - ih, n.y()));
    n.position({ x, y: yy });
    editar!.cambia(c.id, { fx: iw > w + 1 ? x / (w - iw) : c.fx, fy: ih > h + 1 ? yy / (h - ih) : c.fy }, final);
  };
  return (
    <Group {...comun} clipX={0} clipY={0} clipWidth={w} clipHeight={h} width={w} height={h}>
      {editar && !img && <Rect width={w} height={h} fill="rgba(128,128,128,.35)" />}
      {img && e && (
        <KImage
          image={img} x={e.x * w} y={e.y * h} width={iw} height={ih}
          draggable={!!editar && editar.sel === c.id}
          onDragMove={editar && ((ev) => mover(ev.target, false))} onDragEnd={editar && ((ev) => mover(ev.target, true))}
        />
      )}
    </Group>
  );
}

function Logo({ src, comun, w, h, draggable, soltar }: { src: string; comun: Comun & object; w: number; h: number; draggable: boolean; soltar?: (n: Konva.Node) => void }) {
  const img = useImagen(src);
  if (!img) return <Rect {...comun} width={w} height={h} />;
  // el logo no se deforma: cabe en su caja, pegado abajo a la derecha
  const k = Math.min(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
  return (
    <Group {...comun} width={w} height={h} draggable={draggable} onDragEnd={soltar && ((e) => soltar(e.target))}>
      <Rect width={w} height={h} />
      <KImage image={img} x={w - iw} y={h - ih} width={iw} height={ih} />
    </Group>
  );
}

/** Espera las letras y las fotos: así la imagen nunca sale a medias. */
export async function listaPara(p: Hoja, logo: string) {
  await document.fonts.ready;
  await Promise.all([...fotosDe(p).map((c) => pedir(c.src)), pedir(logo).catch(() => {})]);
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
