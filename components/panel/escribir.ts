import type { PedidoTexto, Respuesta, Trozo } from '@/contenido/asistente';
import type { PedidoCharla } from '@/contenido/charla';
import type { PedidoRetoque } from '@/contenido/retoques';

/** Pide un texto y avisa con lo escrito cada vez que llega algo más. Si la conexión se corta a la mitad, devuelve lo que haya. */
export async function escribir(pedido: PedidoTexto | PedidoRetoque | PedidoCharla, alLlegar: (texto: string) => void, signal: AbortSignal): Promise<Respuesta> {
  let va = '', resto = '';
  try {
    const r = await fetch('/panel/asistente/escribir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido), signal });
    const lector = r.body!.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
    for (;;) {
      const { value, done } = await lector.read();
      const renglones = (resto + (value ?? (done ? '\n' : ''))).split('\n');
      resto = renglones.pop()!;
      for (const x of renglones) {
        if (!x.trim()) continue;
        const t = JSON.parse(x) as Trozo;
        if ('fin' in t) return t.fin;
        va = t.va;
      }
      if (done) break;
      if (va) alLlegar(va);
    }
  } catch { /* sin conexión, o la respuesta no era nuestra: se contesta abajo */ }
  return va ? { ok: true, texto: va, modelo: '', cortada: true } : { ok: false, error: 'No hay conexión. Inténtalo otra vez.' };
}
