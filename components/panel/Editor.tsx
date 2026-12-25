'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { avisar, guardar, ponerAlDia, publicar } from '@/app/(panel)/panel/acciones';
import { portadaDe } from '@/contenido/portada';
import { porCompletar } from '@/contenido/retoques';
import { claves, nombreZona, TEXTOS, textosDe, zonas, type Zona } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import type { Aviso } from '@/servidor/avisos';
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

type Props = { inicial: Contenido; revision: number; publicado: Contenido; admin: boolean; conIA: boolean; aviso: Aviso | null };
type Estado = 'guardado' | 'pendiente' | 'guardando' | 'error';
export type Cambia = (f: (c: Contenido) => void) => void;

/**
 * Lo último que se guardó desde esta pestaña. El panel carga las secciones por adelantado: al volver a Contenido,
 * lo cargado puede ser de antes de los últimos cambios. Si es así, se sigue desde lo guardado aquí y no desde lo viejo,
 * que además chocaría con la revisión nueva. Si en el servidor hay algo más nuevo (otra persona, una versión recuperada), gana eso.
 */
let guardadoAqui: { contenido: Contenido; revision: number } | null = null;

export function Editor({ inicial: delServidor, revision: revDelServidor, publicado, admin, conIA, aviso: avisoInicial }: Props) {
  const [desde] = useState(() => (guardadoAqui && guardadoAqui.revision > revDelServidor ? guardadoAqui : { contenido: delServidor, revision: revDelServidor }));
  const inicial = desde.contenido, revision = desde.revision;
  const [c, setC] = useState(inicial);
  // la parte va en la dirección: «atrás» vuelve a la de antes
  const [zona, setZona] = useParte<Zona>('parte', zonas, 'muro');
  const [estado, setEstado] = useState<Estado>('guardado');
  const [error, setError] = useState('');
  const [enWeb, setEnWeb] = useState(publicado);
  const [paso, setPaso] = useState<'va' | 'hecho' | 'sale' | null>(null);
  const [aviso, setAviso] = useState(avisoInicial), [avisando, setAvisando] = useState(false);
  const actual = useRef(inicial), enBorrador = useRef(inicial), rev = useRef(revision), sucio = useRef(false), cerrado = useRef(false), guardo = useRef(false);
  const cola = useRef<Promise<boolean>>(Promise.resolve(true)), reloj = useRef<ReturnType<typeof setTimeout>>(undefined);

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
        const envio = actual.current, r = await guardar(envio, rev.current);
        if (r.ok) { enBorrador.current = envio; rev.current = r.revision; guardadoAqui = { contenido: envio, revision: r.revision }; guardo.current = true; setError(''); setEstado(sucio.current ? 'pendiente' : 'guardado'); return true; }
        if (r.conflicto) cerrado.current = true;
        setError(r.error);
      } catch { setError('No hay conexión. Tus cambios siguen aquí; no cierres esta página.'); }
      sucio.current = true;
      setEstado('error');
      return false;
    });
    return cola.current;
  }, []);

  const cambiar: Cambia = useCallback((f) => {
    const copia = structuredClone(actual.current);
    f(copia);
    actual.current = copia;
    sucio.current = true;
    setC(copia); setEstado('pendiente');
    clearTimeout(reloj.current);
    if (!quitarPrueba.current) reloj.current = setTimeout(guardarYa, 900);
  }, [guardarYa]);
  const pruebas = useMemo<Pruebas>(() => ({
    empezar: (quitar) => { clearTimeout(reloj.current); quitarPrueba.current = quitar; },
    terminar: () => { quitarPrueba.current = null; if (sucio.current) { clearTimeout(reloj.current); reloj.current = setTimeout(guardarYa, 900); } },
  }), [guardarYa]);

  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => { quitarPrueba.current?.(); if (sucio.current) { guardarYa(); e.preventDefault(); } };
    addEventListener('beforeunload', alSalir);
    // al pasar a otra página del panel no hay aviso: se guarda.
    // Guardar no pone al día lo cargado por adelantado (sería en cada tecla); al salir, si se guardó algo, sí
    return () => {
      removeEventListener('beforeunload', alSalir);
      if (sucio.current) guardarYa();
      cola.current.then(() => { if (guardo.current) ponerAlDia().catch(() => {}); });
    };
  }, [guardarYa]);

  // el ✓ se queda un momento y se despide
  useEffect(() => {
    if (paso !== 'hecho' && paso !== 'sale') return;
    const t = setTimeout(() => setPaso(paso === 'hecho' ? 'sale' : null), paso === 'hecho' ? 1500 : 500);
    return () => clearTimeout(t);
  }, [paso]);

  const cambiadas = zonas.filter((z) => huella(parte(c, z)) !== huella(parte(enWeb, z)));
  const fase: Fase = paso === 'sale' && cambiadas.length ? 'mas' : paso ?? (cambiadas.length && estado !== 'error' ? 'mas' : 'no');

  /** Lo que quedó por completar se dice una vez: si está bien así, el segundo toque sigue. */
  function porTerminar(boton: string) {
    const incompleta = cambiadas.map((z) => ({ z, f: falta(parte(actual.current, z)) })).find((x) => x.f), aviso = incompleta ? `${incompleta.z} ${incompleta.f}` : '';
    if (incompleta && avisado.current !== aviso) { avisado.current = aviso; setError(`Falta completar ${incompleta.f} en ${nombreZona(c, incompleta.z)}. Si está bien así, pulsa ${boton} otra vez.`); return true; }
    return false;
  }

  async function alAvisar() {
    quitarPrueba.current?.();
    if (porTerminar('Avisar')) return;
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
    if (porTerminar('Publicar')) return;
    setPaso('va'); setError('');
    // con menos tiempo el aro no se alcanza a ver
    const minimo = new Promise((r) => setTimeout(r, 700));
    let bien = false;
    if (await guardarYa()) {
      // en la misma fila que los guardados: se publica justo lo último que se guardó, aunque se siga escribiendo
      const publicacion = cola.current.then(async () => {
        const enviado = enBorrador.current;
        try {
          const r = await publicar(rev.current);
          if (r.ok) { bien = true; setEnWeb(enviado); dispatchEvent(new Event('avisos')); } else { if (r.conflicto) cerrado.current = true; setError(r.error); }
        } catch { setError('No hay conexión. Revisa la web antes de intentarlo otra vez.'); }
      });
      cola.current = publicacion.then(() => true);
      await publicacion;
      if (bien) await minimo;
    }
    setPaso(bien ? 'hecho' : null);
  }

  const Escena = ESCENAS[zona], partes = cambiadas.map((z) => nombreZona(c, z)).join(', ').replace(/, ([^,]*)$/, ' y $1');
  return (
    <>
      <Cabeza titulo="Contenido" />
      <div className="editor">
        <div className="indice" role="tablist" aria-label="Partes de la web" aria-orientation="vertical">
          {zonas.map((z) => (
            <button key={z} type="button" role="tab" id={`z-${z}`} aria-selected={zona === z} aria-controls="zona" onClick={() => setZona(z)}>
              <span className="nombre">{nombreZona(c, z)}</span>
              {cambiadas.includes(z) && <small className="cambio"><span className="oculto">, con cambios </span>Sin publicar</small>}
            </button>
          ))}
        </div>
        <section id="zona" className="zona" role="tabpanel" aria-labelledby={`z-${zona}`} key={zona}>
          <header className="zona-cabeza">
            <h2 className="oculto">{nombreZona(c, zona)}</h2>
            <p>{donde(c, zona)}</p>
            <div className="acciones"><AbrirVista />{conIA && <AbrirAsistente />}</div>
          </header>
          <Consejo />
          <ConIA value={conIA ? pruebas : null}><Escena c={c} cambiar={cambiar} /></ConIA>
          <NombreZona c={c} cambiar={cambiar} zona={zona} />
        </section>
      </div>
      <VistaPrevia c={c} zona={zona} />
      <Partes etiqueta="Partes de la web" items={zonas.map((z) => ({ clave: z, nombre: nombreZona(c, z), breve: BREVE[z], cambio: cambiadas.includes(z) }))} actual={zona} elegir={(z, reemplazar, paso) => setZona(z as Zona, reemplazar, paso)}
        acciones={<><AbrirVista icono />{conIA && <AbrirAsistente icono />}</>} />

      <div className="flota">
        <Suave>{error && (
          <div className="fallo" role="alert">
            <p>{error}</p>
            {cerrado.current ? <button type="button" onClick={() => { sucio.current = false; location.reload(); }}>Cargar lo último</button>
              : estado === 'error' && <button type="button" onClick={() => guardarYa()}>Reintentar</button>}
          </div>
        )}</Suave>
        {admin && <Publicar fase={fase} partes={partes} alPulsar={alPublicar} />}
        <Suave>{!admin && cambiadas.length > 0 && estado !== 'error' && (
          <Avisar partes={partes} aviso={aviso} nuevo={!aviso || estado !== 'guardado' || rev.current > aviso.revision} ocupado={avisando} alPulsar={alAvisar} />
        )}</Suave>
        <span className="oculto" role="status">{fase === 'va' ? 'Publicando…' : fase === 'hecho' ? 'Publicado. Ya está en la web.' : ''}</span>
      </div>
    </>
  );
}
