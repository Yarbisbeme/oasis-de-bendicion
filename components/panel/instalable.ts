/** Va antes de React: el navegador avisa de que se puede instalar al cargar la página, y ese aviso no se repite. */
export const PREVIO_INSTALAR = `addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.instalable=e;dispatchEvent(new Event('instalable'))});addEventListener('appinstalled',()=>{window.instalable=null;dispatchEvent(new Event('instalable'))});`;
