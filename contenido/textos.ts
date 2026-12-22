import type { Contenido } from './tipos';

/* Todos los textos sueltos de la web. Aquí está el de siempre; lo que cambie el equipo se guarda en contenido.textos. */

/** Las partes del panel, en el orden en que aparecen en la web, con su nombre de siempre. */
export const ZONAS = {
  muro: 'Portada', frase: 'Frase', paneles: 'Invitaciones', reuniones: 'Reuniones', versiculo: 'Versículo', familia: 'Pastores',
  actividades: 'Actividades', ministerios: 'Ministerios', pasos: 'Primer paso', fe: 'Nuestra fe', menu: 'Menú y pie', google: 'Google',
} as const;
export type Zona = keyof typeof ZONAS;
export const zonas = Object.keys(ZONAS) as Zona[];

type Texto = {
  zona: Zona;
  nombre: string;
  de: string;
  max: number;
  /** Se puede dejar vacío, y entonces no aparece en la web. */
  opcional?: true;
  ayuda?: string;
};

const DATOS = {
  proxima: { zona: 'muro', nombre: 'Antes de la próxima reunión', de: 'Próxima reunión', max: 24, ayuda: 'El día y la hora salen solos.' },
  marquesina: { zona: 'muro', nombre: 'Palabras que pasan debajo', de: 'Esperanza\nPerdón\nFamilia\nPalabra\nAdoración\nRestauración', max: 240, ayuda: 'Enter agrega otra.' },

  reunionesTitulo: { zona: 'reuniones', nombre: 'Título', de: 'Te guardamos un lugar', max: 50 },
  reunionesRef: { zona: 'reuniones', nombre: 'Cita bíblica', de: 'Salmo 84:10', max: 40, opcional: true },
  reunionesVerso: { zona: 'reuniones', nombre: 'Versículo', de: 'Porque mejor es un día en tus atrios que mil fuera de ellos.', max: 180, opcional: true },
  calle: { zona: 'reuniones', nombre: 'Calle y número', de: 'Calle Principal 3B', max: 60, ayuda: 'También cambia el mapa, el pie y Google.' },
  sector: { zona: 'reuniones', nombre: 'Sector y ciudad', de: 'Sabana Toro, San Cristóbal', max: 60, ayuda: 'Separados por una coma.' },
  donde: { zona: 'reuniones', nombre: 'Encima de la dirección', de: 'Dónde estamos', max: 30 },
  llegar: { zona: 'reuniones', nombre: 'Botón del mapa', de: 'Cómo llegar', max: 20 },

  versiculoTitulo: { zona: 'versiculo', nombre: 'Título', de: 'Por esto existimos', max: 36 },
  versiculoRef: { zona: 'versiculo', nombre: 'Cita bíblica', de: 'Mateo 28:18-20', max: 40, ayuda: 'Se ve debajo de la Biblia.' },
  versiculoTexto: { zona: 'versiculo', nombre: 'Versículo', de: 'Por tanto, id, y haced discípulos a todas las naciones… y he aquí yo estoy con vosotros todos los días, hasta el fin del mundo.', max: 180 },

  familiaTitulo: { zona: 'familia', nombre: 'Título', de: 'Aquí tienes familia', max: 50 },
  pastores: { zona: 'familia', nombre: 'Nombres de los pastores', de: 'Domingo Valera y Rosanna Araujo', max: 80, ayuda: 'También cambia en la página de la fe y en Google.' },
  familiaTexto: { zona: 'familia', nombre: 'Texto', de: 'Abuelos, padres, jóvenes y niños que oran juntos, se cuidan y crecen en la Palabra. Siempre hay espacio para uno más.', max: 240, opcional: true },
  familiaVerso: { zona: 'familia', nombre: 'Versículo', de: '¡Mirad cuán bueno y cuán delicioso es habitar los hermanos juntos en armonía!', max: 180, opcional: true },
  familiaRef: { zona: 'familia', nombre: 'Cita bíblica', de: 'Salmo 133:1', max: 40, opcional: true },
  pastoresRotulo: { zona: 'familia', nombre: 'Encima de los nombres', de: 'Pastores', max: 30 },

  actividadesRotulo: { zona: 'actividades', nombre: 'Encima del mes', de: 'Actividades', max: 30 },
  actividadesVerso: { zona: 'actividades', nombre: 'Versículo', de: 'Todo tiene su tiempo, y todo lo que se quiere debajo del cielo tiene su hora.', max: 180, opcional: true, ayuda: 'Se ve en computadora, junto al mes.' },
  actividadesRef: { zona: 'actividades', nombre: 'Cita bíblica', de: 'Eclesiastés 3:1', max: 40, opcional: true },

  ministeriosTitulo: { zona: 'ministerios', nombre: 'Título', de: 'Dios puede usarte', max: 50 },
  verFotos: { zona: 'ministerios', nombre: 'En cada tarjeta', de: 'Ver fotos', max: 20 },
  ministeriosTexto: { zona: 'ministerios', nombre: 'Texto', de: '{cantidad} ministerios donde servir. Entra y conoce a los que ya lo hacen.', max: 180, opcional: true, ayuda: 'El número cambia solo cuando agregas o quitas un ministerio.' },
  siguiente: { zona: 'ministerios', nombre: 'Al final de las fotos', de: 'Siguiente', max: 16 },
  salir: { zona: 'ministerios', nombre: 'Botón para salir', de: 'Salir', max: 12 },

  pasosTitulo: { zona: 'pasos', nombre: 'Título', de: 'Da el primer paso', max: 50 },
  pasosTexto: { zona: 'pasos', nombre: 'Texto', de: 'No tienes que resolverlo todo hoy. Empieza por uno.', max: 180, opcional: true },
  paso1Arriba: { zona: 'pasos', nombre: 'Texto pequeño', de: 'Ven un domingo', max: 30 },
  paso1: { zona: 'pasos', nombre: 'Título', de: 'Visítanos', max: 24 },
  paso1Ir: { zona: 'pasos', nombre: 'Enlace', de: 'Ver horarios', max: 20 },
  paso2Arriba: { zona: 'pasos', nombre: 'Texto pequeño', de: 'Lo que creemos', max: 30 },
  paso2: { zona: 'pasos', nombre: 'Título', de: 'Nuestra fe', max: 24 },
  paso2Ir: { zona: 'pasos', nombre: 'Enlace', de: 'Leer', max: 20 },
  paso3Arriba: { zona: 'pasos', nombre: 'Texto pequeño', de: 'Sirve con nosotros', max: 30 },
  paso3: { zona: 'pasos', nombre: 'Título', de: 'Un ministerio', max: 24 },
  paso3Ir: { zona: 'pasos', nombre: 'Enlace', de: 'Explorar', max: 20 },
  paso4Arriba: { zona: 'pasos', nombre: 'Texto pequeño', de: 'Mantente cerca', max: 30 },
  paso4: { zona: 'pasos', nombre: 'Título', de: 'Síguenos', max: 24 },
  paso4Ir: { zona: 'pasos', nombre: 'Enlace', de: 'Instagram', max: 20 },

  feTitulo: { zona: 'fe', nombre: 'Título', de: 'Nuestra fe', max: 24 },
  feRotulo: { zona: 'fe', nombre: 'Encima de los nombres', de: 'Pastores fundadores', max: 30 },
  feTexto: { zona: 'fe', nombre: 'Texto', de: 'Somos una comunidad de fe comprometida con Jesucristo, fundamentada en la Santa Palabra de Dios, guiada por el Espíritu Santo y con fundamentos pentecostales.', max: 300 },
  rumboTitulo: { zona: 'fe', nombre: 'Título', de: 'Hacia dónde vamos', max: 50 },
  misionRef: { zona: 'fe', nombre: 'Cita bíblica de la misión', de: 'Mateo 28:18-20', max: 40, opcional: true },
  mision: { zona: 'fe', nombre: 'Primer cuadro', de: 'Misión', max: 16 },
  vision: { zona: 'fe', nombre: 'Segundo cuadro', de: 'Visión', max: 16 },
  misionTexto: { zona: 'fe', nombre: 'Texto del primer cuadro', de: 'Cumplir con la gran comisión según Mateo 28:18-20. Lograr que el ministerio de la Iglesia Oasis de Bendición II alcance una amplia formación bíblica, teológica y pastoral, a los fines que pueda responder a las demandas de su ministerio.', max: 500 },
  visionTexto: { zona: 'fe', nombre: 'Texto del segundo cuadro', de: 'Ser una iglesia cristocéntrica de influencia en Villa Sabana Toro y zonas aledañas, atenta a las necesidades de sus miembros y de la comunidad, mediante ministerios dinámicos de evangelización y discipulado.', max: 500 },
  valoresTitulo: { zona: 'fe', nombre: 'Título de la primera', de: 'Doce valores', max: 40, ayuda: 'Si cambias la cantidad, cambia también el número aquí.' },
  credoTitulo: { zona: 'fe', nombre: 'Título de la segunda', de: 'Lo que creemos', max: 40 },
  principiosTitulo: { zona: 'fe', nombre: 'Título de la tercera', de: 'Catorce principios', max: 40, ayuda: 'Si cambias la cantidad, cambia también el número aquí.' },

  menuReuniones: { zona: 'menu', nombre: 'Lleva a Reuniones', de: 'Reuniones', max: 16 },
  menuNosotros: { zona: 'menu', nombre: 'Lleva a la frase', de: 'Nosotros', max: 16 },
  menuActividades: { zona: 'menu', nombre: 'Lleva a Actividades', de: 'Actividades', max: 16, ayuda: 'Sale solo cuando hay actividades.' },
  menuMinisterios: { zona: 'menu', nombre: 'Lleva a Ministerios', de: 'Ministerios', max: 16 },
  menuFe: { zona: 'menu', nombre: 'Lleva a la página de la fe', de: 'Nuestra fe', max: 16 },
  menuVisita: { zona: 'menu', nombre: 'Botón', de: 'Visítanos', max: 14 },
  pieGrande: { zona: 'menu', nombre: 'Texto grande', de: 'Vuelve a casa', max: 24, ayuda: 'Corto se ve más grande.' },
  pieDorado: { zona: 'menu', nombre: 'Parte dorada', de: 'casa', max: 24, opcional: true },
  pieVerso: { zona: 'menu', nombre: 'Versículo', de: 'Y cuando aún estaba lejos, lo vio su padre, y fue movido a misericordia.', max: 180, opcional: true },
  pieRef: { zona: 'menu', nombre: 'Cita bíblica', de: 'Lucas 15:20', max: 40, opcional: true },
  pieCuando: { zona: 'menu', nombre: 'Encima de los horarios', de: 'Cuándo', max: 24 },
  pieDonde: { zona: 'menu', nombre: 'Encima de la dirección', de: 'Dónde', max: 24 },
  pieDerechos: { zona: 'menu', nombre: 'Última línea', de: '© 2026 Iglesia Cristiana Evangélica Oasis de Bendición II', max: 100 },
  escribenos: { zona: 'menu', nombre: 'Invitación a escribir', de: 'Escríbenos', max: 20, ayuda: 'Sale en el pie y en el botón de Reuniones.' },
  piePregunta: { zona: 'menu', nombre: 'Texto', de: '¿Tienes preguntas o necesitas oración?', max: 80, opcional: true },
  pieInstagram: { zona: 'menu', nombre: 'Enlace', de: 'Instagram', max: 20 },
  instagram: { zona: 'menu', nombre: 'Dirección de Instagram', de: 'https://www.instagram.com/oasisdebendicionministerio/', max: 120, ayuda: 'Cópiala completa, desde https://' },

  googleTitulo: { zona: 'google', nombre: 'Título', de: 'Oasis de Bendición II · Iglesia en Sabana Toro, San Cristóbal', max: 70 },
  googleCompartir: { zona: 'google', nombre: 'Texto al compartir el enlace', de: 'Iglesia Oasis de Bendición II · Calle Principal 3B, Sabana Toro, San Cristóbal.', max: 160 },
  googleTexto: { zona: 'google', nombre: 'Descripción', de: 'Somos una iglesia cristiana en Sabana Toro, San Cristóbal.', max: 160, ayuda: 'El título de la portada, los horarios y la calle se agregan solos.' },
  googleFeTitulo: { zona: 'google', nombre: 'Título', de: 'Nuestra fe · Oasis de Bendición II', max: 70 },
  googleFeTexto: { zona: 'google', nombre: 'Descripción', de: 'En qué creemos en Oasis de Bendición II, iglesia cristiana evangélica pentecostal en Sabana Toro, San Cristóbal: nuestra misión, visión y declaración de fe.', max: 200 },
} satisfies Record<string, Texto>;

export type ClaveTexto = keyof typeof DATOS;
export const TEXTOS: Record<ClaveTexto, Texto> = DATOS;
export const claves = Object.keys(DATOS) as ClaveTexto[];
export type Textos = Record<ClaveTexto, string>;

const DE_SIEMPRE = Object.fromEntries(claves.map((k) => [k, TEXTOS[k].de])) as Textos;
/** Lo que escribió el equipo; donde no ha tocado nada, el texto de siempre. */
export const textosDe = (c: Pick<Contenido, 'textos'>): Textos => ({ ...DE_SIEMPRE, ...c.textos });
export const nombreZona = (c: Pick<Contenido, 'nombres'> | undefined, z: Zona) => c?.nombres?.[z]?.trim() || ZONAS[z];

export const renglonesDe = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
const CUANTOS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho'];
/** Pone el número de ministerios donde el texto lo pide: "Cinco ministerios donde servir". */
export const conCantidad = (t: string, n: number) => {
  const cuantos = CUANTOS[n] ?? String(n);
  return t.split(/\{cantidad\}/i).reduce((a, b) => a + (/(^|[.!?…]\s*)$/.test(a) ? cuantos : cuantos.toLowerCase()) + b);
};
/** Al revés: guarda el número como un dato, para que cambie solo. */
export const sinCantidad = (t: string, n: number) => t.replace(new RegExp(`(^|\\s)${CUANTOS[n] ?? n}(?=\\s)`, 'i'), '$1{cantidad}');
/** Las comillas las pone la web, aunque también las hayan escrito. */
export const entreComillas = (t: string) => `“${t.trim().replace(/^["“]|["”]$/g, '')}”`;
/** "Ana y Luis" → ["Ana", "Luis"] */
export const personas = (t: string) => t.split(/\s*,\s*|\s+y\s+/).filter(Boolean);
/** El mapa busca la dirección escrita. */
export const mapaDe = (t: Textos) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t.calle}, ${t.sector}, República Dominicana`).replace(/%20/g, '+')}`;
