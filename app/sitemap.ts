import type { MetadataRoute } from 'next';
import { SITIO } from '@/contenido/iglesia';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITIO}/` }, { url: `${SITIO}/fe` }];
}
