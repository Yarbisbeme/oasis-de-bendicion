'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { avisar, compartir, guardar, guardarMios, leerEquipo, ponerAlDia, publicar, type Choque, type Eleccion } from '@/app/(panel)/panel/acciones';
import { aplicar, calcular, camposDe, enLista, igual, poner, SIN_CAMBIOS, valor, zonaDe, type Mios } from '@/contenido/campos';
import { contar } from '@/contenido/registro';
import { portadaDe } from '@/contenido/portada';
import { porCompletar } from '@/contenido/retoques';
import { claves, nombreZona, TEXTOS, textosDe, zonas, type Zona } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import type { Aviso } from '@/servidor/avisos';
import type { Autor, MiosGuardados } from '@/servidor/mios';
import { AvisarEquipo, type ChoqueVisto, type Gente, type GrupoMio } from './AvisarEquipo';
import { CambiosAqui, type CambioAqui } from './CambiosAqui';
import { AbrirAsistente } from './AlLado';
import { Avisar } from './Avisar';
import { Actividades } from './Actividades';
import { Cabeza } from './Cabeza';
import { Fe, Google, Invitaciones, MenuPie, Muro, NombreZona, Pasos, Pastores, Reuniones, Versiculo } from './Escenas';
import { FrasesWeb } from './FrasesWeb';
import { Ministerios } from './Ministerios';
import { Partes } from './Partes';
import { useParte } from './paso';
import { Suave } from './Suave';
import { Publicar, type Fase } from './Publicar';
import { ConIA, type Pruebas } from './Retoque';
import { AbrirVista, VistaPrevia } from './VistaPrevia';
import type { Parte } from './Vivo';

/** Dónde se ve cada parte, para que nadie tenga que adivinar qué está cambiando. */
function donde(c: Contenido, z: Zona) {
  const t = textosDe(c);
  return {
    muro: 'Lo primero que se ve al entrar: el título, el subtítulo y las fotos de detrás.',
    frase: 'El texto grande que se ilumina debajo de la portada. Si hay varias, cada vez que alguien entra sale una distinta.',
    paneles: `Los tres paneles: ${c.paneles.map((p) => p.titulo).join(', ').replace(/, ([^,]*)$/, ' y $1')}.`,
    reuniones: 'Los horarios cambian a la vez en la portada, en Reuniones, en el pie y en Google.',
    versiculo: 'El versículo que acompaña a la Biblia en 3D.',
    familia: `Las dos fotos de los pastores y lo que dice al lado, en la parte «${t.familiaTitulo}».`,
    actividades: `Retiros, vigilias, campañas: lo que viene. Van entre «${t.familiaTitulo}» y «${t.ministeriosTitulo}». Cuando no queda ninguna por delante, la sección no aparece.`,
    ministerios: `Las tarjetas de «${t.ministeriosTitulo}» y lo que se ve al abrirlas.`,
    pasos: 'Los cuatro cuadros del final de la página de inicio.',
    fe: `La página «${t.feTitulo}»: la foto, los textos y las listas.`,
    menu: 'Lo que se repite en todas las páginas: el menú de arriba y el pie.',
    google: 'Lo que sale al buscar la iglesia y al compartir la web. Google tarda unos días en actualizarlo.',
  }[z];
}
/** Se dice una vez, la primera vez que se entra, y no en cada parte. */
const VISTO = 'panel-consejo-tocar';
function Consejo() {
  const [ver, setVer] = useState(false);
  useEffect(() => { try { setVer(!localStorage.getItem(VISTO)); } catch { /* sin almacenamiento, no se enseña */ } }, []);
  if (!ver) return null;
  return (
    <p className="consejo" role="status">
      <span>Toca un texto o una foto para cambiarlo.</span>
      <button type="button" className="texto" onClick={() => { try { localStorage.setItem(VISTO, '1'); } catch { /* se quita solo por ahora */ } setVer(false); }}>Entendido</button>
    </p>
  );
}

/** Lo mismo en pocas palabras, para la lista de partes del celular. */
const BREVE: Record<Zona, string> = {
  muro: 'Título, subtítulo y fotos de entrada', frase: 'El texto grande bajo la portada', paneles: 'Los tres paneles con foto', reuniones: 'Horarios y dirección',
  versiculo: 'El que acompaña a la Biblia en 3D', familia: 'Sus fotos y lo que dice al lado', actividades: 'Retiros, vigilias y campañas', ministerios: 'Las tarjetas y lo que abren',
  pasos: 'Los cuatro cuadros del final', fe: 'La página de lo que creemos', menu: 'Lo que se repite en todas las páginas', google: 'Cómo sale al buscar y al compartir',
};
const ESCENAS: Record<Zona, (p: Parte) => ReactNode> = {
  muro: Muro, frase: FrasesWeb, paneles: Invitaciones, reuniones: Reuniones, versiculo: Versiculo, familia: Pastores,
  actividades: Actividades, ministerios: Ministerios, pasos: Pasos, fe: Fe, menu: MenuPie, google: Google,
};
/** Compara sin importar el orden de los campos: la base de datos los reordena. */
const huella = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

const parte = (c: Contenido, z: Zona) => {
  const t = textosDe(c);
  return [z === 'frase' ? [c.frase, c.frases] : z === 'muro' ? [c.muro, portadaDe(c)] : z === 'menu' ? [c.logo, c.logos, c.redes] : z in c ? c[z as keyof Contenido] : null, claves.filter((k) => TEXTOS[k].zona === z).map((k) => t[k].trim())];
};

/** Lo que la IA dejó por completar, como [hora]. */
const falta = (v: unknown): string | undefined => {
  if (typeof v === 'string') return porCompletar(v);
  if (v && typeof v === 'object') for (const x of Object.values(v)) { const f = falta(x); if (f) return f; }
};

type Props = {
  inicial: Contenido; revision: number; publicado: Contenido; admin: boolean; conIA: boolean; aviso: Aviso | null;
  yo: { id: string; nombre: string };
  /** null: la base todavía no tiene los borradores de cada quien, y se edita el del equipo como antes. */
  mios: MiosGuardados | null;
  autores: Record<string, Autor>;
  demas: Gente;
};
type Estado = 'guardado' | 'pendiente' | 'guardando' | 'error';
export type Cambia = (f: (c: Contenido) => void) => void;
type Marca = { marca: string; tono: 'tuyo' | 'otro' | 'web' };

const primero = (n: string) => n.trim().split(/\s+/)[0];
const leerLocal = <T,>(clave: string): T | null => { try { const v = localStorage.getItem(clave); return v ? JSON.parse(v) as T : null; } catch { return null; } };
const ponerLocal = (clave: string, v: unknown) => { try { if (v === null) localStorage.removeItem(clave); else localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin almacenamiento: queda lo guardado en la cuenta */ } };
/** Lo que el menú de secciones dice de Contenido aunque se esté en otra página. */
export const RESUMEN = 'oasis-resumen-contenido';

/**
 * Lo último que se guardó desde esta pestaña. El panel carga las secciones por adelantado: al volver a Contenido,
 * lo cargado puede ser de antes de los últimos cambios. Si es así, se sigue desde lo guardado aquí y no desde lo viejo,
 * que además chocaría con la revisión nueva. Si en el servidor hay algo más nuevo (otra persona, una versión recuperada), gana eso.
 * Con borradores de cada quien hace lo mismo la copia en el aparato, y al entrar se trae lo último del equipo.
 */
let guardadoAqui: { contenido: Contenido; revision: number } | null = null;

export function Editor({ inicial: delServidor, revision: revDelServidor, publicado, admin, conIA, aviso: avisoInicial, yo, mios: miosIniciales, autores: autoresIniciales, demas }: Props) {
  const [desde] = useState(() => (miosIniciales === null && guardadoAqui && guardadoAqui.revision > revDelServidor ? guardadoAqui : { contenido: delServidor, revision: revDelServidor }));
  const inicial = desde.contenido, revision = desde.revision;
  // con borradores de cada quien, lo que se edita es lo del equipo con lo tuyo encima
  const propio = miosIniciales !== null;
  const [equipo, setEquipo] = useState(inicial);
  const [mios, setMios] = useState<Mios>(miosIniciales ?? SIN_CAMBIOS);
  const [c, setC] = useState(() => (propio ? aplicar(inicial, miosIniciales.cambios) : inicial));
  // la parte va en la dirección: «atrás» vuelve a la de antes
  const [zona, setZona] = useParte<Zona>('parte', zonas, 'muro');
  const [estado, setEstado] = useState<Estado>('guardado');
  const [error, setError] = useState('');
  const [enWeb, setEnWeb] = useState(publicado);
  const [paso, setPaso] = useState<'va' | 'hecho' | 'sale' | null>(null);
  const [aviso, setAviso] = useState(avisoInicial), [avisando, setAvisando] = useState(false);
  const [autores, setAutores] = useState(autoresIniciales), [visto, setVisto] = useState<Record<string, string>>({});
  const [hoja, setHoja] = useState(false), [choques, setChoques] = useState<Choque[]>([]), [errorHoja, setErrorHoja] = useState('');
  const [novedad, setNovedad] = useState<{ nombre: string; partes: string } | null>(null), [avisaste, setAvisaste] = useState(false);
  const actual = useRef(c), enBorrador = useRef(inicial), equipoYa = useRef(inicial), miosYa = useRef(mios);
  const rev = useRef(revision), sucio = useRef(false), cerrado = useRef(false), guardo = useRef(false);
  const cola = useRef<Promise<boolean>>(Promise.resolve(true)), reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const LOCAL = `oasis-mios-${yo.id}`, VISTOS = `oasis-visto-${yo.id}`;

  /** Quita la versión de la IA que se está probando. Mientras hay una puesta no se guarda. */
  const quitarPrueba = useRef<(() => void) | null>(null), avisado = useRef('');

  /** Guarda lo pendiente, de uno en uno. Devuelve si todo quedó guardado. */
  const guardarYa = useCallback(() => {
    clearTimeout(reloj.current);
    cola.current = cola.current.then(async () => {
      if (!sucio.current) return true;
      if (cerrado.current) return false;
      sucio.current = false;
      setEstado('guardando');
      try {
        if (propio) {
          // solo para ti: nadie más lo ve hasta que avisas
          const m = miosYa.current, r = await guardarMios(actual.current, Object.keys(m.cambios), m.bases);
          if (r.ok) { guardo.current = true; setError(''); setEstado(sucio.current ? 'pendiente' : 'guardado'); return true; }
          setError(r.error);
        } else {
          const envio = actual.current, r = await guardar(envio, rev.current);
          if (r.ok) { enBorrador.current = envio; rev.current = r.revision; guardadoAqui = { contenido: envio, revision: r.revision }; guardo.current = true; setError(''); setEstado(sucio.current ? 'pendiente' : 'guardado'); return true; }
          if (r.conflicto) cerrado.current = true;
          setError(r.error);
        }
      } catch { setError(propio ? 'No hay conexión. Tus cambios siguen en este aparato y se guardan al volver la señal.' : 'No hay conexión. Tus cambios siguen aquí; no cierres esta página.'); }
      sucio.current = true;
      setEstado('error');
      return false;
    });
    return cola.current;
  }, [propio]);

  /** Lo tuyo cambió: se anota en este aparato al momento y en tu cuenta al rato. */
  const nuevosMios = useCallback((m: Mios) => {
    miosYa.current = m; setMios(m);
    ponerLocal(LOCAL, Object.keys(m.cambios).length ? { ...m, en: new Date().toISOString() } : null);
  }, [LOCAL]);

  const fijar = useCallback((copia: Contenido) => {
    actual.current = copia;
    sucio.current = true;
    if (propio) nuevosMios(calcular(copia, equipoYa.current, miosYa.current));
    setC(copia); setEstado('pendiente');
    clearTimeout(reloj.current);
    if (!quitarPrueba.current) reloj.current = setTimeout(guardarYa, 900);
  }, [guardarYa, nuevosMios, propio]);
  const cambiar: Cambia = useCallback((f) => {
    const copia = structuredClone(actual.current);
    f(copia);
    fijar(copia);
  }, [fijar]);
  /** Vuelve a lo que tiene el equipo. */
  const deshacer = (campo: string) => { quitarPrueba.current?.(); fijar(poner(structuredClone(actual.current), campo, structuredClone(valor(equipoYa.current, campo)))); };
  const pruebas = useMemo<Pruebas>(() => ({
    empezar: (quitar) => { clearTimeout(reloj.current); quitarPrueba.current = quitar; },
    terminar: () => { quitarPrueba.current = null; if (sucio.current) { clearTimeout(reloj.current); reloj.current = setTimeout(guardarYa, 900); } },
  }), [guardarYa]);

  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => {
      quitarPrueba.current?.();
      if (!sucio.current) return;
      guardarYa();
      // lo tuyo ya está en este aparato: no hace falta detener a nadie
      if (!propio) e.preventDefault();
    };
    addEventListener('beforeunload', alSalir);
    // al pasar a otra página del panel no hay aviso: se guarda.
    // Guardar no pone al día lo cargado por adelantado (sería en cada tecla); al salir, si se guardó algo, sí
    return () => {
      removeEventListener('beforeunload', alSalir);
      if (sucio.current) guardarYa();
      cola.current.then(() => { if (guardo.current) ponerAlDia().catch(() => {}); });
    };
  }, [guardarYa, propio]);

  // lo que quedó en este aparato sin llegar a la cuenta (sin señal, se cerró la app) se recupera
  useEffect(() => {
    setVisto(leerLocal<Record<string, string>>(VISTOS) ?? {});
    if (!propio) return;
    const local = leerLocal<Mios & { en: string }>(LOCAL);
    if (!local?.cambios || local.en <= (miosIniciales.actualizado ?? '') || igual(local.cambios, miosIniciales.cambios)) return;
    const v = aplicar(equipoYa.current, local.cambios);
    nuevosMios(calcular(v, equipoYa.current, local));
    actual.current = v; setC(v);
    sucio.current = true; setEstado('pendiente');
    reloj.current = setTimeout(guardarYa, 900);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- solo al entrar

  /** Trae lo último del equipo. Lo tuyo se queda encima; lo que otra persona avisó se ve al momento. */
  const refrescar = useCallback(async () => {
    const r = await leerEquipo();
    if (!r.ok) return;
    setAutores(r.autores);
    setEnWeb(r.publicado);
    if (r.revision === rev.current) return;
    const antes = equipoYa.current;
    equipoYa.current = r.contenido; enBorrador.current = r.contenido; rev.current = r.revision; setEquipo(r.contenido);
    const v = aplicar(r.contenido, miosYa.current.cambios);
    actual.current = v; setC(v);
    nuevosMios(calcular(v, r.contenido, miosYa.current));
    const nuevas = zonas.filter((z) => huella(parte(antes, z)) !== huella(parte(r.contenido, z)));
    const quien = Object.entries(r.autores).filter(([k, a]) => a.quien !== yo.id && nuevas.includes(zonaDe(k) as Zona)).map(([, a]) => a).sort((a, b) => (a.cuando < b.cuando ? 1 : -1))[0];
    if (nuevas.length && quien) setNovedad({ nombre: primero(quien.nombre), partes: enLista(nuevas.map((z) => nombreZona(r.contenido, z))) });
  }, [nuevosMios, yo.id]);

  // lo que avisan los demás llega mientras editas: cada minuto y al volver a la app
  useEffect(() => {
    if (!propio) return;
    const mirar = () => { if (document.visibilityState === 'visible' && !quitarPrueba.current) refrescar().catch(() => { /* sin conexión: se mira otra vez luego */ }); };
    mirar();
    const t = setInterval(mirar, 60000);
    document.addEventListener('visibilitychange', mirar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', mirar); };
  }, [propio, refrescar]);

  // al salir de una parte, lo que tenía de nuevo ya se vio
  useEffect(() => () => {
    setVisto((v) => { const n = { ...v, [zona]: new Date().toISOString() }; ponerLocal(VISTOS, n); return n; });
  }, [zona, VISTOS]);

  // el ✓ se queda un momento y se despide
  useEffect(() => {
    if (paso !== 'hecho' && paso !== 'sale') return;
    const t = setTimeout(() => setPaso(paso === 'hecho' ? 'sale' : null), paso === 'hecho' ? 1500 : 500);
    return () => clearTimeout(t);
  }, [paso]);
  useEffect(() => {
    if (!avisaste) return;
    const t = setTimeout(() => setAvisaste(false), 3500);
    return () => clearTimeout(t);
  }, [avisaste]);

  const cambiadas = zonas.filter((z) => huella(parte(c, z)) !== huella(parte(enWeb, z)));
  const fase: Fase = paso === 'sale' && cambiadas.length ? 'mas' : paso ?? (cambiadas.length && estado !== 'error' ? 'mas' : 'no');
  // lo del equipo: en el modo de antes, lo que se edita ya es del equipo
  const delEquipo = propio ? equipo : c;
  const camposMios = Object.keys(mios.cambios), cuantos = camposMios.length;

  /** Qué dice cada parte en el menú: lo tuyo sin avisar, lo nuevo de otra persona o lo que falta publicar. */
  const marcas = useMemo(() => Object.fromEntries(zonas.map((z): [Zona, Marca | null] => {
    const tuyos = camposMios.filter((k) => zonaDe(k) === z).length || (propio && huella(parte(c, z)) !== huella(parte(equipo, z)) ? 1 : 0);
    if (tuyos) return [z, { marca: `${tuyos} ${tuyos === 1 ? 'tuyo' : 'tuyos'} sin avisar`, tono: 'tuyo' }];
    if (huella(parte(delEquipo, z)) === huella(parte(enWeb, z))) return [z, null];
    const a = Object.entries(autores).filter(([k]) => zonaDe(k) === z).map(([, x]) => x).sort((x, y) => (x.cuando < y.cuando ? 1 : -1))[0];
    if (!a || a.quien === yo.id) return [z, { marca: 'Sin publicar', tono: 'web' }];
    return [z, !visto[z] || a.cuando > visto[z] ? { marca: `Nuevo de ${primero(a.nombre)}`, tono: 'otro' } : { marca: `De ${primero(a.nombre)}, sin publicar`, tono: 'web' }];
  })) as Record<Zona, Marca | null>, [autores, c, camposMios, delEquipo, enWeb, equipo, propio, visto, yo.id]);

  // el menú de secciones lo dice también desde otras páginas
  const resumen = (() => {
    const cuenta = (n: number) => (n === 1 ? '1 parte' : `${n} partes`);
    const tuyas = zonas.filter((z) => marcas[z]?.tono === 'tuyo').length, nuevas = zonas.filter((z) => marcas[z]?.tono === 'otro').length;
    const falta = zonas.filter((z) => marcas[z]).length;
    return tuyas ? `${cuenta(tuyas)} con cambios tuyos sin avisar` : nuevas ? `Cambios nuevos en ${cuenta(nuevas)}` : falta ? `${cuenta(falta)} sin publicar` : '';
  })();
  useEffect(() => { ponerLocal(RESUMEN, resumen || null); dispatchEvent(new CustomEvent(RESUMEN, { detail: resumen })); }, [resumen]);

  /** Lo que cambió en la parte abierta, campo por campo. */
  const aqui = useMemo<CambioAqui[]>(() => {
    const todos = [...new Set([...camposDe(c), ...camposDe(delEquipo), ...camposDe(enWeb)])].filter((k) => zonaDe(k) === zona);
    return todos.flatMap((k) => {
      const tuyo = propio && k in mios.cambios;
      const [antes, despues] = tuyo ? [valor(equipo, k), valor(c, k)] : [valor(enWeb, k), valor(delEquipo, k)];
      if (igual(antes, despues)) return [];
      const contado = contar({ id: 0, cuando: '', nombre: '', area: 'contenido', campo: k, antes, despues }, c);
      if (!contado?.cambios.length) return [];
      const a = autores[k], mio = !tuyo && a?.quien === yo.id;
      return [{ campo: k, tuyo, mio, quien: tuyo || mio ? yo.nombre : a?.nombre ?? 'Alguien del equipo', cuando: tuyo ? undefined : a?.cuando, que: contado.que, cambios: contado.cambios }];
    });
  }, [autores, c, delEquipo, enWeb, equipo, mios.cambios, propio, yo.id, yo.nombre, zona]);

  /** Lo que quedó por completar se dice una vez: si está bien así, el segundo toque sigue. Devuelve lo que hay que decir. */
  function porTerminar(boton: string): string {
    const incompleta = cambiadas.map((z) => ({ z, f: falta(parte(actual.current, z)) })).find((x) => x.f), aviso = incompleta ? `${incompleta.z} ${incompleta.f}` : '';
    if (incompleta && avisado.current !== aviso) { avisado.current = aviso; return `Falta completar ${incompleta.f} en ${nombreZona(c, incompleta.z)}. Si está bien así, pulsa ${boton} otra vez.`; }
    return '';
  }

  /** Pasa lo tuyo al borrador del equipo y les avisa a los demás. */
  async function pasarAlEquipo(nota: string, elecciones: Record<string, Eleccion>): Promise<{ ok: true } | { ok: false; error: string; choques?: Choque[] }> {
    if (!(await guardarYa())) return { ok: false, error: 'No se pudieron guardar tus cambios. Revisa tu conexión e inténtalo otra vez.' };
    const r = await compartir(elecciones, nota);
    if (!r.ok) return { ok: false, error: r.error, choques: 'choques' in r ? r.choques : undefined };
    // la ventana se cierra antes de que desaparezca el botón que la abrió
    setHoja(false);
    equipoYa.current = r.contenido; enBorrador.current = r.contenido; rev.current = r.revision; setEquipo(r.contenido);
    nuevosMios(SIN_CAMBIOS);
    actual.current = r.contenido; setC(r.contenido);
    setChoques([]);
    if (r.aviso) setAviso(r.aviso);
    return { ok: true };
  }

  async function alCompartir(nota: string, elecciones: Record<string, Eleccion>) {
    quitarPrueba.current?.();
    const queda = porTerminar('Avisar');
    if (queda) { setErrorHoja(queda); return; }
    setAvisando(true); setErrorHoja('');
    // con menos tiempo no se alcanza a leer que está avisando
    const minimo = new Promise((r) => setTimeout(r, 700));
    try {
      const r = await pasarAlEquipo(nota, elecciones);
      await minimo;
      if (r.ok) setAvisaste(true);
      else { if (r.choques?.length) setChoques(r.choques); setErrorHoja(r.error); }
    } catch { setErrorHoja('No hay conexión. Tus cambios están guardados; avisa otra vez en un momento.'); }
    setAvisando(false);
  }

  async function alAvisar() {
    quitarPrueba.current?.();
    const queda = porTerminar('Avisar');
    if (queda) { setError(queda); return; }
    setAvisando(true); setError('');
    // con menos tiempo no se alcanza a leer que está avisando
    const minimo = new Promise((r) => setTimeout(r, 700));
    try {
      if (await guardarYa()) {
        const r = await avisar(cambiadas);
        await minimo;
        if (r.ok) setAviso(r.aviso); else setError(r.error);
      }
    } catch { setError('No hay conexión. Tus cambios están guardados; avisa otra vez en un momento.'); }
    setAvisando(false);
  }

  async function alPublicar() {
    quitarPrueba.current?.();
    const queda = porTerminar('Publicar');
    if (queda) { setError(queda); return; }
    setPaso('va'); setError('');
    // con menos tiempo el aro no se alcanza a ver
    const minimo = new Promise((r) => setTimeout(r, 700));
    let bien = false;
    // lo tuyo sin avisar sale también: primero pasa al equipo, y si chocó con lo de otra persona, eliges en la ventana
    if (propio && Object.keys(miosYa.current.cambios).length) {
      try {
        const r = await pasarAlEquipo('', {});
        if (!r.ok) {
          setPaso(null);
          if (r.choques?.length) { setChoques(r.choques); setErrorHoja(r.error); setHoja(true); } else setError(r.error);
          return;
        }
      } catch { setPaso(null); setError('No hay conexión. La web sigue como estaba.'); return; }
    }
    if (await guardarYa()) {
      // en la misma fila que los guardados: se publica justo lo último que se guardó, aunque se siga escribiendo
      const zonasPub = zonas.filter((z) => huella(parte(enBorrador.current, z)) !== huella(parte(enWeb, z)));
      const publicacion = cola.current.then(async () => {
        const enviado = enBorrador.current;
        try {
          const r = await publicar(rev.current, zonasPub);
          if (r.ok) { bien = true; setEnWeb(enviado); dispatchEvent(new Event('avisos')); }
          // con lo tuyo a salvo en tu cuenta, basta con traer lo que avisaron y publicar otra vez
          else if (r.conflicto && propio) { await refrescar().catch(() => {}); setError('Alguien avisó cambios justo ahora. Ya los ves aquí: revisa y publica otra vez.'); }
          else { if (r.conflicto) cerrado.current = true; setError(r.error); }
        } catch { setError('No hay conexión. Revisa la web antes de intentarlo otra vez.'); }
      });
      cola.current = publicacion.then(() => true);
      await publicacion;
      if (bien) await minimo;
    }
    setPaso(bien ? 'hecho' : null);
  }

  /** Los choques, en palabras: qué tiene cada quien. */
  const choquesVistos = useMemo<ChoqueVisto[]>(() => choques.map((x) => {
    const contado = contar({ id: 0, cuando: '', nombre: '', area: 'contenido', campo: x.campo, antes: x.suyo, despues: x.mio }, c);
    return {
      campo: x.campo, quien: x.quien,
      donde: contado?.que ?? (x.zona ? nombreZona(c, x.zona) : 'lo mismo'),
      filas: (contado?.cambios ?? []).map((f) => ({ que: f.que, mio: f.foto ? (f.despues ? 'otra foto' : '') : f.despues ?? '', suyo: f.foto ? (f.antes ? 'otra foto' : '') : f.antes ?? '' })),
    };
  }), [choques, c]);
  /** Lo tuyo, por parte, como sale en la ventana de avisar. */
  const grupos: GrupoMio[] = camposMios.flatMap((k) => {
    const contado = contar({ id: 0, cuando: '', nombre: '', area: 'contenido', campo: k, antes: valor(equipo, k), despues: valor(c, k) }, c);
    return contado?.cambios.length ? [{ donde: contado.donde, que: contado.que, cambios: contado.cambios }] : [];
  });

  const Escena = ESCENAS[zona], partes = enLista(cambiadas.map((z) => nombreZona(c, z)));
  const esperaAdmin = !admin && aviso && !aviso.atendido;
  return (
    <>
      <Cabeza titulo="Contenido" />
      <div className="editor">
        <div className="indice" role="tablist" aria-label="Partes de la web" aria-orientation="vertical">
          {zonas.map((z) => (
            <button key={z} type="button" role="tab" id={`z-${z}`} aria-selected={zona === z} aria-controls="zona" onClick={() => setZona(z)}>
              <span className="nombre">{nombreZona(c, z)}</span>
              {marcas[z] && <small className={`cambio ${marcas[z]!.tono}`}><span className="oculto">, </span>{marcas[z]!.marca}</small>}
            </button>
          ))}
        </div>
        <section id="zona" className="zona" role="tabpanel" aria-labelledby={`z-${zona}`} key={zona}>
          <header className="zona-cabeza">
            <h2 className="oculto">{nombreZona(c, zona)}</h2>
            <p>{donde(c, zona)}</p>
            <div className="acciones"><AbrirVista />{conIA && <AbrirAsistente />}</div>
          </header>
          <Suave>{novedad && (
            <div className="novedad" role="status">
              <p><b>{novedad.nombre} avisó cambios en {novedad.partes}.</b> Ya los ves aquí{cuantos ? ', junto con los tuyos' : ''}.</p>
              <span><Link href="/panel/historial?ver=cambios">Ver qué cambió</Link><button type="button" className="texto" onClick={() => setNovedad(null)}>Entendido</button></span>
            </div>
          )}</Suave>
          <CambiosAqui filas={aqui} deshacer={deshacer} />
          <Consejo />
          <ConIA value={conIA ? pruebas : null}><Escena c={c} cambiar={cambiar} /></ConIA>
          <NombreZona c={c} cambiar={cambiar} zona={zona} />
        </section>
      </div>
      <VistaPrevia c={c} zona={zona} />
      <Partes etiqueta="Partes de la web" items={zonas.map((z) => ({ clave: z, nombre: nombreZona(c, z), breve: BREVE[z], cambio: !!marcas[z], marca: marcas[z]?.marca, tono: marcas[z]?.tono }))} actual={zona} elegir={(z, reemplazar, paso) => setZona(z as Zona, reemplazar, paso)}
        acciones={<><AbrirVista icono />{conIA && <AbrirAsistente icono />}</>} />

      <div className="flota">
        <Suave>{error && (
          <div className="fallo" role="alert">
            <p>{error}</p>
            {cerrado.current ? <button type="button" onClick={() => { sucio.current = false; location.reload(); }}>Cargar lo último</button>
              : estado === 'error' && <button type="button" onClick={() => guardarYa()}>Reintentar</button>}
          </div>
        )}</Suave>
        <Suave>{avisaste && <p className="avisado-equipo" role="status">Les avisaste. Ya ven tus cambios en el panel.</p>}</Suave>
        <Suave>{propio && cuantos > 0 && (
          <AvisarEquipo cuantos={cuantos} grupos={grupos} choques={choquesVistos} demas={demas} admin={admin} abierta={hoja} ocupado={avisando} error={errorHoja}
            abrir={() => { setErrorHoja(''); setHoja(true); }} cerrar={() => setHoja(false)} alAvisar={alCompartir} />
        )}</Suave>
        {admin && <Publicar fase={fase} partes={partes} alPulsar={alPublicar} />}
        <Suave>{!admin && !propio && cambiadas.length > 0 && estado !== 'error' && (
          <Avisar partes={partes} aviso={aviso} nuevo={!aviso || estado !== 'guardado' || rev.current > aviso.revision} ocupado={avisando} alPulsar={alAvisar} />
        )}</Suave>
        <Suave>{!admin && propio && !cuantos && esperaAdmin && cambiadas.length > 0 && (
          <Avisar partes={partes} aviso={aviso} nuevo={false} ocupado={false} alPulsar={() => {}} />
        )}</Suave>
        <span className="oculto" role="status">{fase === 'va' ? 'Publicando…' : fase === 'hecho' ? 'Publicado. Ya está en la web.' : ''}</span>
      </div>
    </>
  );
}
