import { cuando, dias, finDe, hoy, MESES, partes, sumarDias, vigentes } from './actividades';
import { contraste, PALETA, aHex } from './colores';
import { frasesDe } from './frases';
import { DIAS, hora } from './horario';
import { textosDe } from './textos';
import { esVideo, type Contenido, type Foto } from './tipos';

/* Lo que hace falta para diseñar una publicación con el estilo de la iglesia: estilos, colores y lo que ya dice la web. */

export const ESTILOS = [
  { id: 'foto', nombre: 'Sin diseño' },
  { id: 'grande', nombre: 'Título grande' },
  { id: 'bloque', nombre: 'Bloque' },
  { id: 'verso', nombre: 'Versículo' },
  { id: 'fecha', nombre: 'Fecha' },
  { id: 'letras', nombre: 'Solo letras' },
  { id: 'marco', nombre: 'Marco' },
] as const;
export type Estilo = (typeof ESTILOS)[number]['id'];

export type Diseno = {
  estilo: Estilo;
  /** Fondo, "#rrggbb". El del texto se elige solo para que se lea. */
  color: string;
  titulo: string;
  detalle: string;
  /** El número grande y lo que va debajo. Sin fecha no se ofrece ese estilo. */
  fecha?: { numero: string; dia: string };
  foto: string | null;
  /** Qué punto de la foto manda, de 0 a 1, y cuánto se acerca. Sin diseño puede bajar de 1: se ve completa, con el color alrededor. */
  x: number;
  y: number;
  zoom: number;
};

export const MAX_TITULO_DISENO = 180, MAX_DETALLE = 140, MAX_ZOOM = 3;

const BLANCO = '#fbfaf7', TINTA = '#141518', ORO = '#d9a936', AZUL = '#1b2f86';
export const COLORES = [
  ...['eva', 'ado', 'nin'].map((k) => PALETA.find((p) => p.color === k)!), { color: BLANCO, nombre: 'Blanco' },
  ...PALETA.filter((p) => !['eva', 'ado', 'nin'].includes(p.color)),
].map((p) => ({ hex: aHex(p.color as `#${string}`), nombre: p.nombre }));

/** Los colores que acompañan a un fondo. "claro": el fondo es claro y el texto oscuro. */
export function tonos(fondo: string) {
  const claro = contraste(fondo, '#ffffff') < 4.5, texto = claro ? TINTA : '#ffffff', acento = claro ? AZUL : ORO;
  return { claro, texto, acento: contraste(fondo, acento) >= 3 ? acento : texto, conLogo: fondo === BLANCO };
}

/** Algo que ya está en la web y se puede traer al diseño con un toque. */
export type Traido = { grupo: 'Reuniones' | 'Actividades' | 'Versículos' | 'Frases'; nombre: string; nota: string; /** Días que faltan para la reunión. */ faltan?: number; pone: Pick<Diseno, 'titulo' | 'detalle' | 'estilo' | 'fecha'>; foto?: string };

const corta = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n - 1))}…`);
/** La de mejor calidad, y la más liviana para las miniaturas. */
const tamanos = ({ src, srcSet, ancho }: Foto) => {
  const t = (srcSet ?? `${src} ${ancho}w`).split(', ').map((x) => x.split(' ')).sort((a, b) => parseInt(a[1]) - parseInt(b[1]));
  return { grande: t.at(-1)![0], chica: t[0][0], ancho: parseInt(t.at(-1)![1]) };
};

const fecha = (f: string, nombre: string) => ({ numero: String(partes(f)[2]), dia: `${nombre}\nde ${MESES[partes(f)[1]]}` });
export const fechaDe = (f: string) => fecha(f, cuando({ inicio: f }).split(' ')[0]);

export function deLaWeb(c: Contenido, dia = hoy()): Traido[] {
  const t = textosDe(c), lugar = `${t.calle}, ${t.sector.split(',')[0].replaceAll(' ', '\u00a0')}`;
  const [a, m, d] = partes(dia), semana = new Date(Date.UTC(a, m, d)).getUTCDay();
  const reuniones = c.reuniones.map((r): Traido => {
    const nombre = DIAS[r.diaSemana].toLowerCase(), h = hora(r.minutos), faltan = (r.diaSemana - semana + 7) % 7, culto = /^culto$/i.test(r.nombre.trim());
    return {
      grupo: 'Reuniones', faltan, nombre: r.nombre, nota: `${DIAS[r.diaSemana]} ${h}`,
      pone: { titulo: culto ? `Este ${nombre} te esperamos` : r.nombre, detalle: `${culto ? h : `${DIAS[r.diaSemana]}, ${h}`}\n${lugar}`, estilo: 'grande', fecha: fecha(sumarDias(dia, faltan), nombre) },
    };
  });
  // si dura varios días: "30" y debajo "al 1 de febrero"
  const actividades = vigentes(c.actividades, dia).map((x): Traido => {
    const varios = dias(x) > 1, cual = cuando(x), h = x.minutos === undefined ? '' : hora(x.minutos);
    return {
      grupo: 'Actividades', nombre: x.nombre, nota: cual, foto: tamanos(x.portada).grande,
      pone: { titulo: x.nombre, detalle: [cual[0].toUpperCase() + cual.slice(1), h].filter(Boolean).join('\n'), estilo: 'fecha', fecha: { ...(varios ? fecha(finDe(x), `al ${partes(finDe(x))[2]}`) : fecha(x.inicio, cual.split(' ')[0])), numero: String(partes(x.inicio)[2]) } },
    };
  });
  const versos = [{ texto: t.versiculoTexto, ref: t.versiculoRef }, ...c.paneles.filter((p) => /^["“]/.test(p.texto)).map((p) => ({ texto: p.texto.replace(/^["“]|["”]$/g, ''), ref: p.ref })), ...c.ministerios.map((x) => x.cita)]
    .filter((v, i, todos) => v.texto && todos.findIndex((o) => o.texto === v.texto) === i)
    .map((v): Traido => ({ grupo: 'Versículos', nombre: v.ref || corta(v.texto, 24), nota: v.ref ? corta(v.texto, 26) : '', pone: { titulo: v.texto.slice(0, MAX_TITULO_DISENO), detalle: v.ref, estilo: 'verso', fecha: undefined } }));
  const frases = frasesDe(c).map((f): Traido => {
    const largo = f.texto.length > MAX_TITULO_DISENO && !!f.destaca;
    return { grupo: 'Frases', nombre: corta(f.destaca ?? f.texto, 38), nota: f.ref ?? '', pone: { titulo: corta((largo ? f.destaca! : f.texto).replace(/\.$/, ''), MAX_TITULO_DISENO), detalle: f.ref ?? '', estilo: f.ref ? 'verso' : 'letras', fecha: undefined } };
  });
  return [...reuniones, ...actividades, ...versos, ...frases];
}

export type FotoWeb = { grande: string; chica: string; alt: string };
/** Todas las fotos que hay en la web, sin repetir. */
export function fotosDeLaWeb(c: Contenido): FotoWeb[] {
  const todas = [
    ...(c.actividades ?? []).map((a) => a.portada), ...c.paneles.map((p) => p.foto), ...c.muro.flat().filter((m) => !esVideo(m)) as Foto[],
    ...c.ministerios.flatMap((m) => m.medios.filter((x) => !esVideo(x)) as Foto[]), c.familia.grande, c.familia.pequena, c.fe.foto,
  ].map((f) => ({ ...tamanos(f), alt: f.alt }));
  // la misma foto puede estar en varios tamaños: /img/w/culto.webp y /img/culto.jpg
  const clave = (r: string) => r.replace('/img/w/', '/img/').replace(/(-[mg])?\.\w+$/, '');
  return todas.filter((f, i) => todas.findIndex((o) => clave(o.grande) === clave(f.grande)) === i)
    .map((f) => { const mejor = todas.filter((o) => clave(o.grande) === clave(f.grande)).reduce((a, b) => (b.ancho > a.ancho ? b : a)); return { grande: mejor.grande, chica: f.chica, alt: f.alt || mejor.alt }; });
}

/** Diseños completos para el inicio: lo más cercano primero, y cada día con otros versículos, frases y fotos. */
export function ideasDe(traidos: Traido[], fotos: FotoWeb[], dia = hoy()) {
  const vuelta = Math.floor(Date.parse(dia) / 86400000), hex = (n: string) => COLORES.find((c) => c.nombre === n)!.hex;
  const de = (g: Traido['grupo']) => traidos.filter((t) => t.grupo === g), gira = <T,>(l: T[], cuantas: number, i: number) => l[(vuelta * cuantas + i) % l.length];
  const reuniones = de('Reuniones').sort((a, b) => a.faltan! - b.faltan!), estilos = ['grande', 'marco', 'bloque'] as const;
  const [r1, r2, r3] = reuniones.map((r, i) => ({ ...r, pone: { ...r.pone, estilo: estilos[i % 3] } })), [a1, a2] = de('Actividades'), v = de('Versículos'), f = de('Frases');
  const colores = ['Negro', 'Vino', 'Azul noche', 'Blanco', 'Verde agua', 'Ladrillo'].map(hex);
  const elegidas = [a1, r1, gira(v, 2, 0), gira(f, 1, 0), r2, v.length > 1 ? gira(v, 2, 1) : undefined, a2, r3].filter((x) => x !== undefined).slice(0, colores.length);
  return elegidas.map(({ pone, foto }, i) => {
    const web = foto ? fotos.find((x) => x.grande === foto) : gira(fotos, colores.length, i), conFoto = pone.estilo !== 'letras';
    const d: Diseno = { color: colores[i], foto: conFoto ? foto ?? web?.grande ?? null : null, x: 0.5, y: 0.25, zoom: 1, ...pone };
    return { d, chica: conFoto ? web?.chica ?? foto ?? null : null };
  });
}

/** Con qué se abre el editor: la foto sola. El texto ya está puesto para cuando se elija un estilo. */
export const disenoInicial = (traidos: Traido[]): Diseno => ({ color: COLORES[0].hex, foto: null, x: 0.5, y: 0.25, zoom: 1, ...(traidos[0]?.pone ?? { titulo: '', detalle: '' }), estilo: 'foto' });

/** Lo que Instagram le lee a las personas ciegas: lo escrito en la imagen. */
export const leido = (d: Diseno, max: number) => d.estilo === 'foto' ? '' : corta([d.titulo, d.detalle].map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean).join('. '), max);
