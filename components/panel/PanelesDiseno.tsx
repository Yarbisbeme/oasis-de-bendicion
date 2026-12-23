'use client';

import { useId, type ReactNode, type RefObject } from 'react';
import { COLORES, type FotoWeb } from '@/contenido/diseno';
import type { Logos } from '@/contenido/logo';
import { esFondo, LETRAS, MAX_TEXTO_CAPA, nombreCapa, parejaDe, pesoDe, pintura, tamDe, type Borde, type Capa, type CapaForma, type CapaFoto, type CapaLogo, type CapaTexto, type CapaVelo, type Formato, type Hoja, type Peso, type Relleno, type Tinta } from '@/contenido/plantillas';

/* Lo que se puede cambiar de cada parte del diseño. Lo de la iglesia va primero; lo demás queda detrás de «Más». */

/** grupo: los cambios seguidos del mismo control cuentan como un solo paso al deshacer. */
type Pon<T> = (cambio: Partial<T>, grupo?: string) => void;

export function Rango({ nombre, valor, min = 0, max = 1, paso = 0.01, pon }: { nombre: string; valor: number; min?: number; max?: number; paso?: number; pon: (v: number) => void }) {
  const id = useId();
  return <div className="ds-fila"><label htmlFor={id}>{nombre}</label><input id={id} type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => pon(+e.target.value)} /></div>;
}
function Opciones<T extends string>({ nombre, valor, lista, pon }: { nombre: string; valor: T; lista: [T, string][]; pon: (v: T) => void }) {
  return <div className="ds-par" role="group" aria-label={nombre}>{lista.map(([k, n]) => <button key={k} type="button" aria-pressed={valor === k} onClick={() => pon(k)}>{n}</button>)}</div>;
}
const Mas = ({ nombre, children, abierto }: { nombre: string; children: ReactNode; abierto?: boolean }) => <details className="ds-mas" open={abierto}><summary>{nombre}</summary><div>{children}</div></details>;

/** Los colores de la iglesia y, al final, cualquier otro. autos: los que se eligen solos según el fondo. */
export function Colores({ nombre, valor, fondo, autos, pon }: { nombre: string; valor: Tinta | null; fondo: string; autos?: boolean; pon: (c: `#${string}` | 'texto' | 'acento') => void }) {
  const lista = [...(autos ? [['texto', 'Automático'], ['acento', 'Resaltado']] as const : []), ...COLORES.map((c) => [c.hex as `#${string}`, c.nombre] as const), ...(autos ? [['#ffffff', 'Blanco puro'] as const] : [])];
  const otro = !!valor && !lista.some(([c]) => c === valor), hex = valor ? pintura(valor, fondo) : '#ffffff';
  return (
    <div className="ds-colores" role="group" aria-label={nombre}>
      {lista.map(([c, n]) => <button key={c} type="button" className={c === 'texto' ? 'auto' : undefined} aria-pressed={valor === c} aria-label={n} title={n} style={{ background: pintura(c, fondo) }} onClick={() => pon(c)}>{c === 'texto' && <span style={{ color: fondo }}>A</span>}</button>)}
      <label className={otro ? 'otro puesto' : 'otro'} title="Otro color" style={otro ? { background: hex } : undefined}><span className="oculto">{nombre}: otro color</span><input type="color" value={hex} onChange={(e) => pon(e.target.value.toLowerCase() as `#${string}`)} /></label>
    </div>
  );
}

function ConBorde({ nombre, borde, max, fondo, pon }: { nombre: string; borde?: Borde; max: number; fondo: string; pon: (b: Borde | undefined, grupo: string) => void }) {
  return (
    <>
      <Rango nombre={nombre} valor={borde?.ancho ?? 0} max={max} paso={1} pon={(ancho) => pon(ancho ? { ancho, color: borde?.color ?? '#ffffff' } : undefined, 'borde')} />
      {borde && <Colores nombre={`Color del ${nombre.toLowerCase()}`} valor={borde.color} fondo={fondo} pon={(color) => pon({ ...borde, color }, 'borde-color')} />}
    </>
  );
}

/* ---------- texto ---------- */

const NOMBRE_PESO: Record<Peso, string> = { 400: 'Fina', 500: 'Media', 600: 'Semi', 700: 'Negrita', 800: 'Extra' };

export function PanelTexto({ c, formato, fondo, pon, campo, llena }: { c: CapaTexto; formato: Formato; fondo: string; pon: Pon<CapaTexto>; campo: RefObject<HTMLTextAreaElement | null>; llena: ReactNode }) {
  const pesos = LETRAS.find((l) => l.id === c.letra)!.pesos;
  return (
    <div className="ds-texto">
      <label htmlFor="ds-escrito" className="oculto">Texto de {nombreCapa(c)}</label>
      <textarea ref={campo} id="ds-escrito" rows={2} value={c.texto} maxLength={MAX_TEXTO_CAPA} onChange={(e) => pon({ texto: e.target.value, ...(c.campo && { mano: true }) }, 'escribir')} />
      {llena}
      <Rango nombre="Tamaño" valor={Math.round(tamDe(c, formato))} min={16} max={c.campo === 'numero' ? 900 : 400} paso={1} pon={(tam) => pon(c.por?.[formato]?.tam ? { por: { ...c.por, [formato]: { ...c.por[formato], tam } } } : { tam }, 'tam')} />
      <Colores nombre="Color del texto" valor={c.color} fondo={fondo} autos pon={(color) => pon({ color }, 'color')} />
      <div className="ds-letras" role="group" aria-label="Letra">
        {LETRAS.map((l) => <button key={l.id} type="button" id={`letra-${l.id}`} aria-pressed={c.letra === l.id} style={{ fontFamily: `var(${l.variable})`, fontWeight: l.id === 'titulo' ? 700 : undefined }} onClick={() => pon({ letra: l.id, peso: pesoDe(l.id, c.peso), ...(l.id !== 'serif' && l.id !== 'titulo' && { cursiva: false }) })}>{l.nombre}</button>)}
      </div>
      <div className="ds-junto">
        <Opciones nombre="Alinear" valor={c.alinear} lista={[['left', 'Izq.'], ['center', 'Centro'], ['right', 'Der.']]} pon={(alinear) => pon({ alinear })} />
        <div className="ds-par" role="group" aria-label="Forma">
          <button type="button" aria-pressed={!!c.mayus} onClick={() => pon({ mayus: !c.mayus || undefined })}>AA</button>
          <button type="button" className="serif" aria-label="Cursiva" aria-pressed={!!c.cursiva} onClick={() => pon({ cursiva: !c.cursiva || undefined })}>I</button>
        </div>
      </div>
      {pesos.length > 1 && <Opciones nombre="Grosor" valor={String(pesoDe(c.letra, c.peso))} lista={pesos.map((p): [string, string] => [String(p), NOMBRE_PESO[p]])} pon={(p) => pon({ peso: +p as Peso })} />}
      <Mas nombre="Efectos" abierto={!!(c.sombra || c.contorno || c.caja)}>
        <Rango nombre="Sombra" valor={c.sombra ?? 0} pon={(v) => pon({ sombra: v || undefined }, 'sombra')} />
        <ConBorde nombre="Contorno" borde={c.contorno} max={24} fondo={fondo} pon={(contorno, g) => pon({ contorno }, g)} />
        <label className="ds-si"><input id="texto-caja" type="checkbox" checked={!!c.caja} onChange={(e) => pon({ caja: e.target.checked ? { color: 'acento', opacidad: 1, radio: 0.2 } : undefined })} />Fondo detrás del texto</label>
        {c.caja && (
          <>
            <Colores nombre="Color detrás del texto" valor={c.caja.color} fondo={fondo} autos pon={(color) => pon({ caja: { ...c.caja!, color } }, 'caja-color')} />
            <Rango nombre="Opacidad" valor={c.caja.opacidad} pon={(opacidad) => pon({ caja: { ...c.caja!, opacidad } }, 'caja-op')} />
            <Rango nombre="Esquinas" valor={c.caja.radio} pon={(radio) => pon({ caja: { ...c.caja!, radio } }, 'caja-r')} />
          </>
        )}
      </Mas>
      <Mas nombre="Espacios">
        <Rango nombre="Renglones" valor={c.linea} min={0.7} max={1.8} pon={(linea) => pon({ linea }, 'linea')} />
        <Rango nombre="Letras" valor={c.espacio} min={-0.08} max={0.4} pon={(espacio) => pon({ espacio }, 'espacio')} />
        <Rango nombre="Opacidad" valor={c.opacidad ?? 1} min={0.05} pon={(opacidad) => pon({ opacidad }, 'opacidad')} />
      </Mas>
    </div>
  );
}

/* ---------- foto ---------- */

export function PanelFoto({ c, fondo, pon }: { c: CapaFoto; fondo: string; pon: Pon<CapaFoto> }) {
  const luz = !!(c.brillo || c.contraste || c.gris || c.desenfoque);
  return (
    <>
      <Mas nombre="Forma y borde" abierto={!!(c.radio || c.borde)}>
        <Rango nombre="Esquinas" valor={c.radio ?? 0} pon={(v) => pon({ radio: v || undefined }, 'radio')} />
        <ConBorde nombre="Borde" borde={c.borde} max={48} fondo={fondo} pon={(borde, g) => pon({ borde }, g)} />
        <Rango nombre="Opacidad" valor={c.opacidad ?? 1} min={0.05} pon={(opacidad) => pon({ opacidad }, 'opacidad')} />
      </Mas>
      <Mas nombre="Luz y color" abierto={luz || !!c.tinte}>
        <Rango nombre="Brillo" valor={c.brillo ?? 0} min={-1} pon={(v) => pon({ brillo: v || undefined }, 'brillo')} />
        <Rango nombre="Contraste" valor={c.contraste ?? 0} min={-1} pon={(v) => pon({ contraste: v || undefined }, 'contraste')} />
        <Rango nombre="Tinte" valor={c.tinte ?? 0} pon={(v) => pon({ tinte: v || undefined }, 'tinte')} />
        <Rango nombre="Desenfoque" valor={c.desenfoque ?? 0} pon={(v) => pon({ desenfoque: v || undefined }, 'desenfoque')} />
        <label className="ds-si"><input id="foto-gris" type="checkbox" checked={!!c.gris} onChange={(e) => pon({ gris: e.target.checked || undefined })} />Blanco y negro</label>
        {(luz || !!c.tinte) && <button type="button" className="texto" onClick={() => pon({ brillo: undefined, contraste: undefined, gris: undefined, tinte: undefined, desenfoque: undefined })}>Quitar los ajustes</button>}
      </Mas>
    </>
  );
}

/* ---------- fondo ---------- */

export function PanelFondo({ p, fotos, tapado, dejarVer, pon, ponCapa, borrosa, mover }: {
  p: Hoja; fotos: FotoWeb[]; /** Una foto cubre toda la hoja. */ tapado: boolean; dejarVer: () => void; pon: (h: Partial<Hoja>, grupo?: string) => void; ponCapa: (id: string, c: Partial<Capa>, grupo: string) => void;
  /** Pone o quita la foto borrosa de atrás. */ borrosa: (si: boolean) => void; mover: (id: string) => void;
}) {
  const r = p.relleno, velo = p.capas.find((c): c is CapaVelo => c.tipo === 'velo'), detras = p.capas.find((c): c is CapaFoto => esFondo(c)), foto = p.capas.find((c): c is CapaFoto => c.tipo === 'foto' && !!c.src && !c.imagen && !esFondo(c));
  const poner = (x: Partial<Relleno>, g: string) => pon({ relleno: { ...r, ...x } as Relleno }, g);
  return (
    <div className="ds-color">
      <Colores nombre="Color del fondo" valor={p.fondo as Tinta} fondo={p.fondo} pon={(fondo) => pon({ fondo }, 'fondo')} />
      <Opciones nombre="Tipo de fondo" valor={detras ? 'foto' : r?.tipo ?? 'liso'} lista={[['liso', 'Liso'], ['degradado', 'Degradado'], ['foto', 'Foto']]} pon={(t) => { if (t === 'foto') return detras ? undefined : borrosa(true); if (detras) borrosa(false); pon({ relleno: t === 'liso' ? undefined : { tipo: 'degradado', hasta: parejaDe(p.fondo), angulo: 160 } }); }} />
      {r && !detras && (
        <>
          <Colores nombre="Hasta este color" valor={r.hasta as Tinta} fondo={p.fondo} pon={(hasta) => poner({ hasta }, 'hasta')} />
          <Rango nombre="Dirección" valor={r.angulo} max={360} paso={5} pon={(angulo) => poner({ angulo }, 'angulo')} />
        </>
      )}
      {detras && (
        <>
          <div className="ds-fotos chicas">{fotos.map((x, i) => <button key={x.grande} type="button" aria-pressed={detras.src === x.grande} aria-label={`De fondo: ${x.alt || `foto ${i + 1}`}`} onClick={() => ponCapa(detras.id, { src: x.grande, fx: 0.5, fy: 0.5 }, 'fondo-foto')}><img src={x.chica} alt="" loading="lazy" /></button>)}</div>
          <Rango nombre="Desenfoque" valor={detras.desenfoque ?? 0} pon={(v) => ponCapa(detras.id, { desenfoque: v || undefined }, 'desenfoque')} />
          <Rango nombre="Color encima" valor={detras.tinte ?? 0} pon={(v) => ponCapa(detras.id, { tinte: v || undefined }, 'fondo-tinte')} />
          <button type="button" id="fondo-mover" className="texto" onClick={() => mover(detras.id)}>Moverla o agrandarla</button>
        </>
      )}
      {(r || detras) && tapado && <div className="ds-tapado"><p>La foto de delante tapa el fondo.</p><button type="button" id="fondo-ver" className="boton" onClick={dejarVer}>Dejar ver el fondo</button></div>}
      {(velo || foto) && <h3>Color sobre la foto</h3>}
      {velo && <Rango nombre="Franja" valor={velo.fuerza ?? 1} max={1.6} pon={(fuerza) => ponCapa(velo.id, { fuerza }, 'fuerza')} />}
      {foto && <Rango nombre="Toda" valor={foto.tinte ?? 0} pon={(v) => ponCapa(foto.id, { tinte: v || undefined }, 'tinte')} />}
    </div>
  );
}

/* ---------- formas y logo ---------- */

export function PanelElemento({ c, fondo, logos, pon }: { c: CapaForma | CapaLogo; fondo: string; logos: Logos; pon: (x: Partial<CapaForma> | Partial<CapaLogo>, grupo?: string) => void }) {
  // mientras la web siga con el de siempre, el principal es el primero de los incluidos
  const cual = c.tipo === 'logo' ? c.cual ?? (c.version && !logos.subido ? logos.versiones[0].id : undefined) : undefined, elegido = logos.versiones.find((v) => v.id === cual);
  return (
    <div className="ds-color">
      {c.tipo === 'logo' ? (
        <>
          <div className="ds-logos" role="group" aria-label="Qué logo">
            <button type="button" aria-pressed={!c.cual && !c.version} onClick={() => pon({ cual: undefined, version: undefined })}><span>Auto</span>Según el fondo</button>
            {logos.subido && <button type="button" aria-pressed={!cual && !!c.version} onClick={() => pon({ cual: undefined, version: c.version ?? 'color' })}><span><img src={logos.principal} alt="" /></span>El de la web</button>}
            {logos.versiones.map((v) => <button key={v.id} type="button" aria-pressed={cual === v.id} onClick={() => pon({ cual: v.id, version: undefined })}><span className={v.oscuro ? 'noche' : undefined}><img src={v.src} alt="" /></span>{v.nombre}</button>)}
          </div>
          <Opciones nombre="Color del logo" valor={c.version ?? (elegido && !elegido.calado ? 'color' : '')} lista={[['color', 'A color'], ['blanco', 'Blanco'], ['negro', 'Negro'], ['letras', 'Letras']] as [string, string][]} pon={(v) => pon({ version: v as CapaLogo['version'] })} />
          <small>Si no eliges color, va el que se lee sobre el fondo. Puedes agregar otras versiones en Contenido, Menú y pie.</small>
        </>
      ) : (
        <>
          <Colores nombre="Color" valor={c.color} fondo={fondo} autos pon={(color) => pon({ color }, 'color')} />
          {!c.circulo && <Rango nombre="Esquinas" valor={c.radio ?? 0} pon={(v) => pon({ radio: v || undefined }, 'radio')} />}
          <ConBorde nombre="Borde" borde={c.borde} max={48} fondo={fondo} pon={(borde, g) => pon({ borde }, g)} />
        </>
      )}
      <Rango nombre="Opacidad" valor={c.opacidad ?? 1} min={0.05} pon={(opacidad) => pon({ opacidad }, 'opacidad')} />
    </div>
  );
}
