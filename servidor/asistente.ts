import 'server-only';
import { leerPublicado } from '@/contenido';
import { cuando, detalle, hoy, partes, vigentes } from '@/contenido/actividades';
import { BIBLIA, perfilDe, type Perfil, type Tarjeta, type TipoPedido } from '@/contenido/asistente';
import { escrita, proximas } from '@/contenido/calendario';
import { conHorario, detalleHorario } from '@/contenido/horario';
import { NOMBRE } from '@/contenido/iglesia';
import { renglonesDe, textosDe } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import { clienteSesion } from './supabase';

/* La IA no entra a la base de datos. En cada pedido el servidor junta lo publicado en la web, el perfil del asistente y las
   últimas publicaciones de Instagram, y se lo manda al servicio de IA junto con lo que pidió la persona. Si cambia la misión en el
   panel, el siguiente pedido ya la usa: no hay nada que entrenar. */

/** Lo que ayuda a cada modelo a no gastar la respuesta pensando. El nombre es el de la API, que a veces no es el de la página de NVIDIA. */
const AJUSTES: Record<string, object> = {
  'z-ai/glm-5.3-flash': { reasoning_effort: 'low' },
  'qwen/qwen4-35b-a3b': { chat_template_kwargs: { enable_thinking: false } },
  'moonshotai/kimi-k3.1-pro': { reasoning_effort: 'low' },
};
const NVIDIA = 'https://integrate.api.nvidia.com/v1';

/** Con qué servicio se habla. Sin IA_URL es NVIDIA; con ella, cualquiera que use el formato de OpenAI, con su propia clave y sus modelos.
    La clave de NVIDIA nunca se manda a otra dirección. null: falta algo. */
function servicio() {
  const url = process.env.IA_URL?.trim().replace(/\/+$/, '');
  const clave = (url ? process.env.IA_CLAVE : process.env.NVIDIA_API_KEY)?.trim();
  const modelos = (process.env.IA_MODELOS ?? '').split(',').map((m) => m.trim()).filter(Boolean);
  if (!modelos.length && !url) modelos.push(...Object.keys(AJUSTES));
  return clave && modelos.length ? { url: url || NVIDIA, clave, modelos } : null;
}

/** Lo que se espera a cada modelo y a todos juntos. La página permite 120 segundos: siempre alcanza para contestar algo. */
const ESPERA = 35000, PLAZO = 100000;
/** Un texto usa unos 500. El resto es para los modelos que piensan antes de escribir. */
const MAX_TOKENS = 3000;
const EJEMPLOS = 6;

export const conClave = () => !!servicio();

/** Para la página. null: falta instalar la tabla en la base de datos. */
export async function leerAsistente() {
  const { data, error } = await (await clienteSesion()).from('asistente').select('perfil, revision, actualizado, perfiles(nombre)').single();
  if (error?.code === 'PGRST205') return null;
  if (error) throw new Error('No se pudo leer el perfil del asistente.');
  return {
    perfil: perfilDe(data.perfil),
    revision: data.revision as number,
    actualizado: data.actualizado as string | null,
    autor: (data.perfiles as unknown as { nombre: string } | null)?.nombre ?? null,
  };
}

const lista = (t: string[]) => t.map((x) => `- ${x}`).join('\n');
const seccion = (titulo: string, cuerpo: string | undefined) => (cuerpo?.trim() ? `## ${titulo}\n${cuerpo.trim()}` : '');

/** Todo lo que la IA sabe de la iglesia, en el orden en que le sirve. */
export function contexto(c: Contenido, perfil: Perfil, publicaciones: string[]) {
  const t = textosDe(c);
  const actividades = vigentes(c.actividades);
  const fechas = proximas().map((f) => `${escrita(f.fecha)}: ${f.nombre}`);
  return [
    `# ${NOMBRE}`,
    `Iglesia cristiana evangélica pentecostal en ${t.sector}, República Dominicana. Dirección: ${t.calle}, ${t.sector}. Pastores: ${t.pastores}. Instagram: ${t.instagram}`,
    seccion('Quiénes somos', t.feTexto),
    seccion(t.mision, `${t.misionTexto}${t.misionRef ? ` (${t.misionRef})` : ''}`),
    seccion(t.vision, t.visionTexto),
    seccion(t.valoresTitulo, lista(c.fe.valores)),
    seccion(t.credoTitulo, lista(c.fe.credo)),
    seccion('Reuniones', detalleHorario(c.reuniones.map(conHorario))),
    seccion('Ministerios', lista(c.ministerios.map((m) => `${m.nombre}: ${m.resumen || m.descripcion} (${m.cita.ref})`))),
    seccion('Actividades que vienen', actividades.length ? lista(actividades.map((a) => `${a.nombre}, ${cuando(a)}${detalle(a) ? `, ${detalle(a)}` : ''}: ${a.descripcion}`)) : 'Ninguna anunciada.'),
    seccion('Fechas especiales de los próximos días', lista(fechas)),
    seccion('Fechas propias de la iglesia', perfil.fechas && lista(renglonesDe(perfil.fechas))),
    seccion('Lo que está pasando ahora', perfil.ahora),
    seccion('Cómo hablamos', perfil.voz),
    seccion('A quién le hablamos', perfil.publico),
    seccion('Palabras que usamos', perfil.si),
    seccion('Lo que evitamos', perfil.no),
    seccion('Publicaciones nuestras que ya salieron (copia su estilo, no su contenido)', publicaciones.map((p, i) => `### ${i + 1}\n${p}`).join('\n\n')),
  ].filter(Boolean).join('\n\n');
}

const REGLAS = (biblia: string, dia = hoy()) => `Eres quien ayuda al equipo de comunicación de la iglesia ${NOMBRE} a preparar sus publicaciones.
Hoy es ${escrita(dia)} de ${partes(dia)[0]}.
Escribe siempre en español, como la iglesia habla, para gente de República Dominicana.
Usa la versión ${biblia} para los versículos. Cita solo los que conoces bien, con su referencia exacta; si dudas, no pongas ninguno.
No inventes fechas, horas, lugares, nombres ni actividades: usa solo los de abajo. Si falta un dato, déjalo entre corchetes, como [hora].
No hables de política ni compares con otras iglesias. No uses datos personales de nadie.
Devuelve solo lo que se pide, listo para copiar, sin explicar lo que hiciste. Texto plano: Instagram no entiende asteriscos, negritas ni títulos.`;

const INSTRUCCION: Record<TipoPedido, (texto: string) => string> = {
  instagram: (x) => `Escribe el texto de una publicación de Instagram sobre esto: ${x}\nEmpieza con una primera línea que haga detenerse a quien pasa. Menos de 1.200 letras. Termina con una invitación clara y, en una línea aparte, entre 5 y 10 etiquetas con #.`,
  ideas: (x) => `Propón 6 ideas de publicaciones para Instagram${x ? ` sobre esto: ${x}` : ' para las próximas dos semanas, teniendo en cuenta las fechas y actividades que vienen'}.\nUna por línea, numeradas: el formato (foto, carrusel, reel o historia), el tema y una primera línea posible.`,
  etiquetas: (x) => `Sugiere entre 10 y 15 etiquetas con # para esta publicación: ${x}\nMezcla las de la iglesia, las del lugar (San Cristóbal, República Dominicana) y las cristianas que más se usan en español. Todas en una línea, separadas por espacios.`,
  libre: (x) => x,
};

/** Lo que ya tiene la publicación, para que el texto le quede bien. */
function deLaTarjeta({ formato, fotos }: Tarjeta) {
  const dicen = fotos.flatMap(({ escrito, seVe }, i) => {
    const dice = [escrito && `dice «${escrito}»`, seVe && `se ve: ${seVe}`].filter(Boolean);
    return dice.length ? [`Foto ${i + 1}: ${dice.join('; ')}`] : [];
  });
  return [
    formato === 'reel' ? 'Acompaña a un reel, un video corto.' : fotos.length > 1 ? `Acompaña a un carrusel de ${fotos.length} fotos.` : fotos.length ? 'Acompaña a una foto.' : '',
    dicen.length ? `Esto es lo que ya tiene. Puedes usar sus datos, pero no repitas igual lo que la imagen ya dice:\n${lista(dicen)}` : '',
  ].filter(Boolean).join('\n');
}

export type Respuesta = { ok: true; texto: string; modelo: string; cortada: boolean } | { ok: false; error: string };

/** Quita el razonamiento de los modelos que piensan en voz alta y las marcas de formato, que en Instagram se verían tal cual. Las etiquetas (#Fe) no llevan espacio y se quedan. */
const limpio = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^\s*<think>[\s\S]*$/i, '')
  .replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,6}[ \t]+/gm, '').trim();

type Salida = { choices?: { finish_reason?: string | null; message?: { content?: string | null } }[] };

/** Lo que devuelve la IA. Quien llama ya comprobó que es del equipo. */
export async function preguntar(tipo: TipoPedido, texto: string, tarjeta?: Tarjeta): Promise<Respuesta> {
  const ia = servicio(), limite = Date.now() + PLAZO;
  if (!ia) return { ok: false, error: 'Falta la clave de la IA en Vercel. El README dice cuál.' };
  const base = await clienteSesion();
  const [contenido, perfil, publicadas] = await Promise.all([
    leerPublicado(),
    base.from('asistente').select('perfil').single(),
    base.from('instagram').select('texto').eq('estado', 'publicada').neq('texto', '').order('publicado', { ascending: false }).limit(EJEMPLOS),
  ]);
  // sin el perfil escribiría con otra voz y sin lo que hay que evitar: mejor avisar
  if (perfil.error) return { ok: false, error: 'No se pudo leer lo que sabe de la iglesia. Inténtalo otra vez.' };
  const datos = perfilDe(perfil.data.perfil);
  // sin publicaciones todavía, o sin la tabla de Instagram, sigue igual
  const ejemplos = (publicadas.data ?? []).map((x) => (x.texto as string).trim()).filter(Boolean);
  const messages = [
    { role: 'system', content: `${REGLAS(datos.biblia || BIBLIA)}\n\n${contexto(contenido, datos, ejemplos)}` },
    { role: 'user', content: [INSTRUCCION[tipo](texto), tarjeta && deLaTarjeta(tarjeta)].filter(Boolean).join('\n\n') },
  ];

  let ocupado = false, cortada: Respuesta | null = null;
  for (const modelo of ia.modelos) {
    const queda = limite - Date.now();
    if (queda < 5000) break;
    let r: Response, json: Salida | null = null;
    try {
      r = await fetch(`${ia.url}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ia.clave}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ model: modelo, messages, temperature: 0.7, top_p: 0.9, max_tokens: MAX_TOKENS, stream: false, ...AJUSTES[modelo] }),
        cache: 'no-store', signal: AbortSignal.timeout(Math.min(ESPERA, queda)),
      });
      if (r.ok) json = await r.json();
    } catch (e) {
      console.warn('La IA no respondió:', modelo, e instanceof Error ? e.name : 'desconocido');
      continue;
    }
    if (r.status === 401 || r.status === 403) return { ok: false, error: 'El servicio de IA no aceptó la clave. Revísala en Vercel.' };
    if (!r.ok) { if (r.status === 429) ocupado = true; console.warn('La IA rechazó el pedido:', modelo, r.status); continue; }
    const parte = json?.choices?.[0], salida = limpio(parte?.message?.content ?? '');
    if (salida && parte?.finish_reason !== 'length') return { ok: true, texto: salida, modelo, cortada: false };
    // a medias es mejor que nada, pero antes se prueba con los demás
    if (salida) cortada ??= { ok: true, texto: salida, modelo, cortada: true };
    console.warn(salida ? 'La IA cortó la respuesta:' : 'La IA devolvió una respuesta vacía:', modelo);
  }
  return cortada ?? { ok: false, error: ocupado ? 'Se hicieron muchos pedidos seguidos. Espera un minuto y vuelve a intentarlo.' : 'La IA no respondió. Inténtalo en un momento.' };
}
