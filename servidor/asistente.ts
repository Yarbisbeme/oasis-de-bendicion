import 'server-only';
import { leerPublicado } from '@/contenido';
import { cuando, detalle, vigentes } from '@/contenido/actividades';
import { BIBLIA, esquemaPerfil, type Perfil, type TipoPedido } from '@/contenido/asistente';
import { escrita, proximas } from '@/contenido/calendario';
import { conHorario, detalleHorario } from '@/contenido/horario';
import { NOMBRE } from '@/contenido/iglesia';
import { renglonesDe, textosDe } from '@/contenido/textos';
import type { Contenido } from '@/contenido/tipos';
import { clienteSesion } from './supabase';

/* La IA no entra a la base de datos. En cada pedido el servidor junta lo publicado en la web, el perfil del asistente y las
   últimas publicaciones de Instagram, y se lo manda a NVIDIA junto con lo que pidió la persona. Si cambia la misión en el
   panel, el siguiente pedido ya la usa: no hay nada que entrenar. */

const API = process.env.NVIDIA_API ?? 'https://integrate.api.nvidia.com/v1';
/** NVIDIA retira modelos a menudo: se prueba el siguiente si uno ya no existe. NVIDIA_MODEL (separados por coma) cambia la lista sin tocar el código. */
const MODELOS = (process.env.NVIDIA_MODEL ?? 'mistralai/mistral-large-4-1t-a52b,z-ai/glm-5-3-flash,meta/llama-3.3-70b-instruct')
  .split(',').map((m) => m.trim()).filter(Boolean);
const EJEMPLOS = 6;

export const conClave = () => !!process.env.NVIDIA_API_KEY?.trim();

/** Para la página. null: falta instalar la tabla en la base de datos. */
export async function leerAsistente() {
  const { data, error } = await (await clienteSesion()).from('asistente').select('perfil, revision, actualizado, perfiles(nombre)').single();
  if (error?.code === 'PGRST205') return null;
  if (error) throw new Error('No se pudo leer el perfil del asistente.');
  const leido = esquemaPerfil.safeParse(data.perfil);
  return {
    perfil: leido.success ? leido.data : {},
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

const REGLAS = (biblia: string) => `Eres quien ayuda al equipo de comunicación de la iglesia ${NOMBRE} a preparar sus publicaciones.
Escribe siempre en español, como la iglesia habla, para gente de República Dominicana.
Usa la versión ${biblia} para los versículos. Cita solo los que conoces bien, con su referencia exacta; si dudas, no pongas ninguno.
No inventes fechas, horas, lugares, nombres ni actividades: usa solo los de abajo. Si falta un dato, déjalo entre corchetes, como [hora].
No hables de política ni compares con otras iglesias. No uses datos personales de nadie.
Devuelve solo lo que se pide, listo para copiar, sin explicar lo que hiciste.`;

const INSTRUCCION: Record<TipoPedido, (texto: string) => string> = {
  instagram: (x) => `Escribe el texto de una publicación de Instagram sobre esto: ${x}\nEmpieza con una primera línea que haga detenerse a quien pasa. Menos de 1.200 letras. Termina con una invitación clara y, en una línea aparte, entre 5 y 10 etiquetas con #.`,
  ideas: (x) => `Propón 6 ideas de publicaciones para Instagram${x ? ` sobre esto: ${x}` : ' para las próximas dos semanas, teniendo en cuenta las fechas y actividades que vienen'}.\nUna por línea, numeradas: el formato (foto, carrusel, reel o historia), el tema y una primera línea posible.`,
  etiquetas: (x) => `Sugiere entre 10 y 15 etiquetas con # para esta publicación: ${x}\nMezcla las de la iglesia, las del lugar (San Cristóbal, República Dominicana) y las cristianas que más se usan en español. Todas en una línea, separadas por espacios.`,
  libre: (x) => x,
};

export type Respuesta = { ok: true; texto: string; modelo: string } | { ok: false; error: string };

/** Los modelos que piensan en voz alta devuelven su razonamiento entre etiquetas: no le sirve a nadie. */
const limpio = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^\s*<think>[\s\S]*$/i, '').trim();

async function llamar(modelo: string, sistema: string, pedido: string) {
  return fetch(`${API}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.NVIDIA_API_KEY!.trim()}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ model: modelo, messages: [{ role: 'system', content: sistema }, { role: 'user', content: pedido }], temperature: 0.7, top_p: 0.9, max_tokens: 1400, stream: false }),
    signal: AbortSignal.timeout(45000),
  });
}

/** Lo que devuelve la IA. Quien llama ya comprobó que es del equipo. */
export async function preguntar(tipo: TipoPedido, texto: string): Promise<Respuesta> {
  if (!conClave()) return { ok: false, error: 'Falta NVIDIA_API_KEY en Vercel.' };
  const base = await clienteSesion();
  const [contenido, perfil, publicadas] = await Promise.all([
    leerPublicado(),
    base.from('asistente').select('perfil').single(),
    base.from('instagram').select('texto').eq('estado', 'publicada').neq('texto', '').order('publicado', { ascending: false }).limit(EJEMPLOS),
  ]);
  const p = esquemaPerfil.safeParse(perfil.data?.perfil);
  const datos: Perfil = p.success ? p.data : {};
  // sin publicaciones todavía, o sin la tabla de Instagram, sigue igual
  const ejemplos = (publicadas.data ?? []).map((x) => (x.texto as string).trim()).filter(Boolean);
  const sistema = `${REGLAS(datos.biblia || BIBLIA)}\n\n${contexto(contenido, datos, ejemplos)}`;
  const pedido = INSTRUCCION[tipo](texto);

  for (const modelo of MODELOS) {
    let r: Response;
    try { r = await llamar(modelo, sistema, pedido); } catch (e) {
      console.warn('NVIDIA no respondió:', modelo, e instanceof Error ? e.name : e);
      continue;
    }
    if (r.status === 401 || r.status === 403) return { ok: false, error: 'NVIDIA no aceptó la clave. Revisa NVIDIA_API_KEY en Vercel.' };
    if (r.status === 429) return { ok: false, error: 'Se hicieron muchos pedidos seguidos. Espera un minuto y vuelve a intentarlo.' };
    if (!r.ok) { console.warn('NVIDIA rechazó el modelo:', modelo, r.status); continue; }
    const json = await r.json().catch(() => null) as { choices?: { message?: { content?: string | null } }[] } | null;
    const salida = limpio(json?.choices?.[0]?.message?.content ?? '');
    if (salida) return { ok: true, texto: salida, modelo };
    console.warn('NVIDIA devolvió una respuesta vacía:', modelo);
  }
  return { ok: false, error: 'Ningún modelo de NVIDIA respondió. Inténtalo en un momento.' };
}

