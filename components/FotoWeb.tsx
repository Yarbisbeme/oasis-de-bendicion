import type { Foto } from '@/contenido/tipos';

type Props = { foto: Foto; sizes?: string; prioridad?: boolean; perezosa?: boolean };

export function FotoWeb({ foto, sizes, prioridad, perezosa }: Props) {
  return (
    <img
      loading={perezosa ? 'lazy' : undefined}
      decoding={perezosa ? 'async' : undefined}
      fetchPriority={prioridad ? 'high' : undefined}
      sizes={foto.srcSet ? sizes : undefined}
      srcSet={foto.srcSet}
      src={foto.src}
      width={foto.ancho}
      height={foto.alto}
      alt={foto.alt}
    />
  );
}
