import { CAMPOS as PERFIL } from './asistente';
import { frasesPropias } from './frases';
import { hora } from './horario';
import { LOGO } from './logo';
import { portadaDe } from './portada';
import { nombreZona, TEXTOS, ZONAS, type ClaveTexto, type Zona } from './textos';
import type { Contenido } from './tipos';

/* Cuenta en español lo que la base anotó: qué parte cambió, qué decía antes y qué dice ahora. */

export type Fila = { id: number; cuando: string; quien?: string | null; nombre: string; area: string; campo: string; antes: unknown; despues: unknown; nota?: string | null };
/** Un texto o una foto, antes y después. Sin "antes" se agregó; sin "despues" se quitó. */
export type Cambio = { que: string; antes?: string; despues?: string; foto?: true };
export type Contado = { donde: string; que: string; cambios: Cambio[] };

type Obj = Record<string, unknown>;
const esObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const texto = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const orden = (v: unknown): string => JSON.stringify(v, (_, x) => (esObj(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)) ?? '';

const CAMPOS: Record<string, string> = {
  titulo: 'Título', subtitulo: 'Subtítulo', destaca: 'Parte destacada', texto: 'Texto', ref: 'Cita bíblica', cita: 'Versículo', nombre: 'Nombre', descripcion: 'Descripción', resumen: 'Resumen',
  dia: 'Día', hora: 'Hora', minutos: 'Hora', inicio: 'Empieza', fin: 'Termina', color: 'Color', lado: 'Lado del texto', encuadre: 'Encuadre', alt: 'Descripción de la foto',
  foto: 'Foto', portada: 'Foto de portada', medios: 'Fotos', grande: 'Foto grande', pequena: 'Foto pequeña', valores: 'Valores', credo: 'Lo que creemos', principios: 'Principios',
};
/** Lo que no le dice nada a una persona: sale de otro dato que sí se cuenta. */
const CALLADOS = new Set(['srcSet', 'ancho', 'alto', 'id', 'diaSemana']);
const DE_CAMPO: Record<string, [Zona, string]> = {
  muro: ['muro', 'Fotos de la portada'], portada: ['muro', 'Título de la portada'], frase: ['frase', 'Frase'], frases: ['frase', 'Frases'], paneles: ['paneles', 'Invitaciones'], reuniones: ['reuniones', 'Reuniones'],
  familia: ['familia', 'Fotos'], actividades: ['actividades', 'Actividades'], ministerios: ['ministerios', 'Ministerios'], fe: ['fe', 'Contenido'],
  logo: ['menu', 'Logo'], logos: ['menu', 'Versiones del logo'], redes: ['menu', 'Otras redes'],
};

/** Lo que se ve mientras nadie lo ha cambiado. */
const DE_SIEMPRE: Record<string, unknown> = { portada: portadaDe({} as Contenido), frases: frasesPropias({} as Contenido), logo: LOGO };

/** La imagen de una foto, o la portada de un video. */
const imagen = (v: unknown) => (esObj(v) ? texto(v.src) || texto(v.poster) : '');
const llamado = (v: unknown) => (esObj(v) ? texto(v.nombre) || texto(v.titulo) || texto(v.texto) : texto(v));
const enPalabras = (clave: string, v: unknown): string => {
  if (clave === 'minutos' && typeof v === 'number') return hora(v);
  if (clave === 'lado') return { izq: 'Izquierda', der: 'Derecha', aba: 'Abajo', arr: 'Arriba' }[texto(v)] ?? texto(v);
  return texto(v);
};

/** Lo que cambió entre dos valores. Lo agregado y lo quitado de una lista se nombra, no se compara con lo que quedó en su lugar. */
export function diferencias(antes: unknown, despues: unknown, que = '', clave = ''): Cambio[] {
  if (orden(antes) === orden(despues)) return [];
  const [ia, id] = [imagen(antes), imagen(despues)];
  if (ia || id) {
    // la misma foto con otra descripción
    if (ia === id && esObj(antes) && esObj(despues) && antes.video === despues.video) {
      const [a, d] = [{ alt: antes.alt }, { alt: despues.alt }];
      return texto(a.alt) === texto(d.alt) ? [{ que: que || 'Foto' }] : [{ que: `${que ? `${que}, d` : 'D'}escripción de la foto`, ...(texto(a.alt) && { antes: texto(a.alt) }), ...(texto(d.alt) && { despues: texto(d.alt) }) }];
    }
    return [{ que: que || 'Foto', foto: true, ...(ia && { antes: ia }), ...(id && { despues: id }) }];
  }
  if (Array.isArray(antes) || Array.isArray(despues)) {
    const a = Array.isArray(antes) ? antes : [], d = Array.isArray(despues) ? despues : [];
    const ha = a.map(orden), hd = d.map(orden);
    if (a.length === d.length) {
      if ([...ha].sort().join() === [...hd].sort().join()) return [{ que: `${que ? `${que}: c` : 'C'}ambió el orden` }];
      return a.flatMap((x, i) => {
        const n = esObj(x) && !imagen(x) ? llamado(x) : '';
        return diferencias(x, d[i], n ? `${que ? `${que}, ` : ''}«${corto(n)}»` : que, clave);
      });
    }
    const suelto = (x: unknown, lado: 'antes' | 'despues'): Cambio => (imagen(x) ? { que: que || 'Foto', foto: true, [lado]: imagen(x) } : { que, [lado]: llamado(x) || 'Uno sin nombre' });
    // lo que está en los dos lados, aunque también se haya editado, no se agregó ni se quitó
    const nombres = (l: unknown[]) => new Set(l.map(llamado).filter(Boolean)), [na, nd] = [nombres(a), nombres(d)];
    return [
      ...a.filter((x, i) => !hd.includes(ha[i]) && !(esObj(x) && nd.has(llamado(x)))).map((x) => suelto(x, 'antes')),
      ...d.filter((x, i) => !ha.includes(hd[i]) && !(esObj(x) && na.has(llamado(x)))).map((x) => suelto(x, 'despues')),
      ...a.flatMap((x, i) => {
        const n = esObj(x) ? llamado(x) : '', par = n && !hd.includes(ha[i]) ? d.find((y) => esObj(y) && llamado(y) === n) : undefined;
        return par ? diferencias(x, par, `«${corto(n)}»`) : [];
      }),
    ];
  }
  if (esObj(antes) || esObj(despues)) {
    const a = esObj(antes) ? antes : {}, d = esObj(despues) ? despues : {};
    if (clave === 'encuadre') return [{ que: que || 'Encuadre' }];
    return [...new Set([...Object.keys(a), ...Object.keys(d)])]
      .filter((k) => !CALLADOS.has(k) && !(k === 'minutos' && ('hora' in a || 'hora' in d)))
      .flatMap((k) => diferencias(a[k], d[k], [que, CAMPOS[k] ?? k].filter(Boolean).join(', '), k));
  }
  const [ta, td] = [enPalabras(clave, antes), enPalabras(clave, despues)];
  return [{ que, ...(ta && { antes: ta }), ...(td && { despues: td }) }];
}
const corto = (t: string) => (t.length > 40 ? `${t.slice(0, 38).trimEnd()}…` : t);

const ROL: Record<string, string> = { admin: 'Administrador', editor: 'Editor' };

/** null: es algo que esta versión del panel no conoce. */
export function contar(f: Fila, c?: Pick<Contenido, 'nombres'>): Contado | null {
  const a = f.antes, d = f.despues, da = esObj(a) ? a : {}, dd = esObj(d) ? d : {};
  if (f.area === 'contenido') {
    if (f.campo === 'publicado') return { donde: 'Web', que: `Publicó ${texto(dd.partes) || 'los cambios'}`, cambios: [] };
    if (f.campo.startsWith('textos.')) {
      const t = TEXTOS[f.campo.slice(7) as ClaveTexto];
      // sin valor guardado se ve el texto de siempre
      return t ? { donde: nombreZona(c, t.zona), que: t.nombre, cambios: diferencias(a ?? t.de, d ?? t.de) } : null;
    }
    if (f.campo === 'nombres') return { donde: 'Panel', que: 'Nombres de las partes', cambios: Object.keys({ ...da, ...dd }).flatMap((k) => diferencias(da[k] ?? ZONAS[k as Zona], dd[k] ?? ZONAS[k as Zona])) };
    const [z, que] = DE_CAMPO[f.campo] ?? [];
    return z ? { donde: nombreZona(c, z), que: que!, cambios: diferencias(a ?? DE_SIEMPRE[f.campo], d ?? DE_SIEMPRE[f.campo]) } : null;
  }
  if (f.area === 'instagram') {
    const que = { nueva: 'Preparó una publicación', cambio: 'Cambió una publicación', quitada: 'Quitó una publicación', enviada: 'Publicó en la cuenta', programada: 'Programó una publicación', sin_hora: 'Le quitó la hora a una publicación', en_facebook: 'Publicó en Facebook', sin_facebook: 'Dejó una publicación solo en Instagram' }[f.campo];
    if (!que) return null;
    const cambios = f.campo === 'cambio' ? [...diferencias(texto(da.texto), texto(dd.texto), 'Texto'), ...(dd.medios ? [{ que: 'Fotos, video o diseño' }] : [])]
      : [{ que: 'Texto', ...(f.campo === 'quitada' ? { antes: texto(da.texto) || 'Sin texto' } : { despues: texto(dd.texto) || 'Sin texto' }) }];
    return { donde: 'Instagram', que, cambios };
  }
  if (f.area === 'disenos') {
    const n = texto(dd.nombre) || texto(da.nombre), que = { nueva: `Guardó la plantilla «${n}»`, cambio: `Cambió la plantilla «${n}»`, quitada: `Quitó la plantilla «${n}»` }[f.campo];
    return que ? { donde: 'Diseños', que, cambios: [] } : null;
  }
  if (f.area === 'reserva') {
    const que = { propuesta: 'Propuso algo para la reserva', agregada: 'Agregó algo a la reserva', aprobada: 'Aprobó algo de la reserva', quitada: 'Quitó algo de la reserva', encendida: 'Encendió el cambio automático', apagada: 'Apagó el cambio automático' }[f.campo];
    const lado = f.campo === 'quitada' ? 'antes' : 'despues', v = lado === 'antes' ? a : d;
    return que ? { donde: 'Reserva', que, cambios: v ? [imagen(v) ? { que: 'Foto', foto: true, [lado]: imagen(v) } : { que: 'Frase', [lado]: llamado(v) }] : [] } : null;
  }
  if (f.area === 'asistente') return { donde: 'Asistente', que: 'Lo que sabe la IA', cambios: Object.keys({ ...da, ...dd }).flatMap((k) => diferencias(da[k], dd[k], PERFIL[k as keyof typeof PERFIL]?.nombre ?? '')) };
  if (f.area === 'equipo') {
    const p = texto(dd.persona), que = { alta: `Agregó a ${p}`, permiso: `Cambió el permiso de ${p}`, acceso: `Le devolvió el acceso a ${p}`, sin_acceso: `Le quitó el acceso a ${p}`, clave: `Le dio una clave nueva a ${p}` }[f.campo];
    const rol = (v: unknown) => ROL[texto(v)] ?? '';
    return que ? { donde: 'Equipo', que, cambios: f.campo === 'permiso' ? [{ que: 'Permiso', antes: rol(da.rol), despues: rol(dd.rol) }] : f.campo === 'alta' ? [{ que: 'Permiso', despues: rol(dd.rol) }] : [] } : null;
  }
  return null;
}
