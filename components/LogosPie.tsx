import { MIOB } from '@/contenido/logo';
import type { Foto } from '@/contenido/tipos';

/** Los tres del pie: la iglesia, la Iglesia de Dios y MIOB. */
export const LogosPie = ({ logo }: { logo: Foto }) => (
  <p className="logos">
    <img loading="lazy" src={logo.src} width={logo.ancho} height={logo.alto} alt="Oasis de Bendición II" />
    <b aria-hidden="true">+</b>
    <img loading="lazy" src="/img/iglesia-de-dios.png" width={200} height={200} alt="Iglesia de Dios" />
    <b aria-hidden="true">+</b>
    <img loading="lazy" className="miob" src={MIOB.src} width={MIOB.ancho} height={MIOB.alto} alt="MIOB" />
  </p>
);
