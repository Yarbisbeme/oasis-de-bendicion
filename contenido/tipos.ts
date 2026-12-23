import type { Color } from './colores';
import type { ClaveTexto, Zona } from './textos';

/* La forma del contenido que el panel podrá cambiar. Los componentes solo conocen estos tipos. */

export type Foto = {
  src: string;
  alt: string;
  ancho: number;
  alto: number;
  /** Otros tamaños de la misma foto, para que el celular descargue menos. */
  srcSet?: string;
};

export type Video = { video: string; poster: string; alt: string };
export type Medio = Foto | Video;
export const esVideo = (m: Medio): m is Video => 'video' in m;

export type Cita = { texto: string; ref: string };

/** Un versículo, o una frase sin cita. */
export type Frase = { texto: string; ref?: string };

/** Las del texto grande de la portada. "destaca" es la parte que va en azul. */
export type FraseWeb = Frase & { destaca?: string };

export type Reunion = {
  dia: string;
  /** 0 = domingo. */
  diaSemana: number;
  /** Minutos desde la medianoche, hora de Santo Domingo. */
  minutos: number;
  nombre: string;
  hora: string;
  foto: string;
};

export type Ministerio = {
  nombre: string;
  color: Color;
  /** Dónde va el texto en el visor. */
  lado: 'izq' | 'der' | 'aba' | 'arr';
  descripcion: string;
  resumen?: string;
  cita: Cita;
  /** Qué parte de la portada se ve con la puerta cerrada. */
  encuadre: { x: string; y: string };
  /** El primero es la portada. Máximo cinco. */
  medios: [Foto, ...Medio[]];
};

/** Con menos se ve vacío; con más, las tarjetas cerradas no caben. */
export const MIN_MINISTERIOS = 3, MAX_MINISTERIOS = 8;

/** Algo puntual de la iglesia: un retiro, una vigilia, una campaña. Se ve en la web desde que se publica hasta que pasa su último día. */
export type Actividad = {
  nombre: string;
  descripcion: string;
  /** Día de calendario en Santo Domingo, "AAAA-MM-DD". */
  inicio: string;
  /** Solo si dura más de un día. */
  fin?: string;
  /** Hora de comienzo, en minutos desde la medianoche. Opcional. */
  minutos?: number;
  portada: Foto;
};

/** Con más, el carrusel se vuelve largo y nadie llega a las últimas. */
export const MAX_ACTIVIDADES = 6, MAX_DIAS_ACTIVIDAD = 31;

export type Panel = { titulo: string; texto: string; ref: string; foto: Foto };

/** El título grande de la web y el texto debajo. "destaca" es la parte dorada. */
export type TextoPortada = { titulo: string; destaca?: string; subtitulo: string };

/** "oscuro": la que se usa sola sobre fondos oscuros. */
export type LogoExtra = { id: string; nombre: string; foto: Foto; oscuro?: true };

export type Contenido = {
  /** Los textos sueltos que cambió el equipo. Los demás son los de siempre (textos.ts). */
  textos?: Partial<Record<ClaveTexto, string>>;
  /** Sin este campo se usa el logo de siempre (logo.ts). */
  logo?: Foto;
  /** Otras versiones del logo: en blanco, horizontal, solo el símbolo. No salen en la web; se usan en los diseños. */
  logos?: LogoExtra[];
  /** Direcciones de otras redes, además de Instagram. El nombre sale de la dirección (redes.ts). */
  redes?: string[];
  /** Cómo llama el equipo a cada parte dentro del panel. No sale en la web. */
  nombres?: Partial<Record<Zona, string>>;
  /** Sin este campo se usa el texto de siempre (portada.ts). */
  portada?: TextoPortada;
  /** Tres columnas; en celular se ven las dos primeras. */
  muro: Medio[][];
  /** Al entrar sale una al azar. Sin este campo se usa la de siempre (frases.ts). */
  frases?: FraseWeb[];
  /** La que pone la reserva: se suma a las demás. */
  frase?: Frase;
  paneles: Panel[];
  reuniones: Reunion[];
  ministerios: Ministerio[];
  familia: { grande: Foto; pequena: Foto };
  /** Sin este campo, o vacío, la sección no aparece. */
  actividades?: Actividad[];
  fe: { foto: Foto; valores: string[]; credo: string[]; principios: string[] };
};
