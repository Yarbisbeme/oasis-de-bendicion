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
  /** Color: clase c-* de inicio.css. */
  color: 'jov' | 'ado' | 'dan' | 'eva' | 'nin';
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

export type Panel = { titulo: string; texto: string; ref: string; foto: Foto };

export type Contenido = {
  /** Tres columnas; en celular se ven las dos primeras. */
  muro: Medio[][];
  /** Una palabra para ti, debajo de la portada. Sin ella, ese espacio no aparece. */
  frase?: Frase;
  paneles: Panel[];
  reuniones: Reunion[];
  ministerios: Ministerio[];
  familia: { grande: Foto; pequena: Foto };
  fe: { foto: Foto; valores: string[]; credo: string[]; principios: string[] };
};
