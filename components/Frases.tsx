import type { FraseWeb } from '@/contenido/tipos';
import { Palabras } from './Palabras';

/* La página se guarda ya hecha para todos, así que la frase se elige en el navegador, antes de que se vea.
   No repite la de la última vez. Sin JavaScript queda la primera. */
const AL_AZAR = `(()=>{const f=[...document.querySelectorAll('[data-frase]')],n=f.length;if(n<2)return;let a=-1,i;try{a=+(sessionStorage.getItem('frase')??-1)}catch{}do i=Math.floor(Math.random()*n);while(i===a);f.forEach((e,j)=>{e.hidden=j!==i});try{sessionStorage.setItem('frase',i)}catch{}})()`;

export function Frases({ frases }: { frases: FraseWeb[] }) {
  return (
    <>
      {frases.map((f, i) => {
        // un versículo va entre comillas, y también puede tener unas palabras en azul
        const texto = f.ref ? `“${f.texto.replace(/^["“]|["”]$/g, '')}”` : f.texto;
        const corte = f.destaca ? texto.indexOf(f.destaca) : -1, fin = corte + (f.destaca?.length ?? 0);
        return (
          <div key={i} data-frase="" hidden={i > 0} suppressHydrationWarning>
            <p data-light="">
              {corte < 0 ? <Palabras efecto="luz" texto={texto} /> : (
                <>
                  <Palabras efecto="luz" texto={texto.slice(0, corte)} />
                  <em><Palabras efecto="luz" texto={texto.slice(corte, fin)} /></em>
                  <Palabras efecto="luz" texto={texto.slice(fin)} />
                </>
              )}
            </p>
            {f.ref && <span className="ref">{f.ref}</span>}
          </div>
        );
      })}
      <script dangerouslySetInnerHTML={{ __html: AL_AZAR }} />
    </>
  );
}
