import { draftMode } from 'next/headers';

/** Recuerda al equipo que está viendo el borrador, no la web de todos. */
export async function BarraVista() {
  if (!(await draftMode()).isEnabled) return null;
  return (
    <form className="vista-previa" method="post" action="/panel/vista/salir">
      <style>{`.vista-previa{position:fixed;z-index:60;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:6px 6px 6px 20px;border-radius:999px;background:#fbfaf7;color:#141518;font:500 15px/1.2 var(--title);box-shadow:0 6px 30px rgba(0,0,0,.35);white-space:nowrap}
.vista-previa button{min-height:44px;padding:0 18px;border:0;border-radius:999px;background:var(--blue);color:#fff;font:inherit;cursor:pointer}`}</style>
      <span>Vista previa</span><button>Volver al panel</button>
    </form>
  );
}
