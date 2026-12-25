# Oasis de Bendición II

Web de la Iglesia Cristiana Evangélica Oasis de Bendición II, en Sabana Toro, San Cristóbal, República Dominicana. Hecha con Next.js, con una Biblia 3D que se abre al bajar por la página.

**[Ver la web](https://iglesiaoasisdebendicion2.com)** · [English summary](#english-summary)

![Portada de la web: el título "Nadie está demasiado lejos" junto a un muro de fotos de la iglesia](docs/portada.webp)

## La Biblia 3D

![La Biblia se abre, pasa sus páginas y se acerca hasta que se lee Mateo 28:18-20](docs/biblia.webp)

El scroll abre el libro, pasa las hojas y acerca la cámara hasta que Mateo 28:18-20 se puede leer. No usa un modelo ni un video: la geometría, el cuero de la tapa, el papel y el texto de las páginas se generan con código.

- **Fuera del hilo principal.** Three.js dibuja en un Web Worker con `OffscreenCanvas`, para que el libro no frene el scroll. Si el navegador no lo admite, el mismo código corre en la página.
- **Texto real.** Un pequeño compositor justifica los versículos a dos columnas y pone en rojo las palabras de Jesús.
- **Hojas que se doblan.** Cada página se curva segmento a segmento y nunca atraviesa el bloque de hojas.
- **Solo cuando hace falta.** Se prepara con el primer gesto del visitante, y deja de dibujar cuando está abierta y quieta.

## Los ministerios

![Visor del ministerio Adorah, con dos fotos y un panel azul con su descripción](docs/ministerios.webp)

Cada ministerio se abre a pantalla completa con su propio color y su propia composición de texto y fotos.

## En el celular

![Tres pantallas en celular: portada, Mateo 28 y el ministerio Adorah](docs/celular.webp)

## Rendimiento

Mejora medida en la versión anterior de la web, en HTML estático. Lighthouse 13 en modo móvil, con un servidor local con compresión:

| | Antes | Después |
|---|---|---|
| Rendimiento | 64 a 73 | 92 y 93 |
| Accesibilidad | 92 | 100 |
| Buenas prácticas | 100 | 100 |
| SEO | 100 | 100 |

Son 3 mediciones antes y 2 después. El cambio que más pesó fue dejar de preparar la Biblia 3D durante la carga. También ayudaron las fotos más pequeñas para celular y las letras que ya no bloquean la página.

## Tecnologías

- [Next.js](https://nextjs.org) 16 y React 19, con TypeScript y páginas estáticas
- [Supabase](https://supabase.com) para las cuentas, el contenido y los archivos del panel
- [Three.js](https://threejs.org) r128 para la Biblia
- [GSAP](https://gsap.com) con ScrollTrigger, y [Lenis](https://github.com/darkroomengineering/lenis) para el scroll suave
- Geist y EB Garamond
- Vercel

## Estructura

| Carpeta | Qué contiene |
|---|---|
| `app/(web)/` | Páginas públicas, inicio y Nuestra fe, con sus estilos |
| `components/` | Partes de la página: portada, ministerios, menú y pie |
| `contenido/` | Fotos, videos, horarios y ministerios como datos con tipos |
| `app/(panel)/`, `servidor/` | Panel de contenido, sesión y permisos |
| `supabase/`, `pruebas/` | Base de datos, sus reglas de acceso y las pruebas de permisos |
| `efectos/` | Movimiento: scroll, galería, visor de ministerios y coreografía de la Biblia |
| `public/biblia/` | Escena 3D, que corre en un Web Worker, y el texto de sus páginas |
| `public/img/`, `public/video/` | Fotos y videos |

La página llega completa en HTML y los efectos se suman después, así que el contenido se lee aunque no cargue JavaScript. Todo el contenido sale de `leerContenido()`, para poder cambiar su origen sin tocar los componentes.

## Verla en tu computadora

Necesitas Node.js 20.9 o más reciente.

```bash
git clone https://github.com/Yarbisbeme/oasis-de-bendicion.git
cd oasis-de-bendicion
npm install
npm run dev
```

Luego abre http://localhost:3000. Para revisar los tipos, usa `npm run tipos`.

## Panel de contenido

En `/panel` el equipo de la iglesia cambia fotos, videos, horarios y textos sin tocar código. Cada parte se edita sobre su propio diseño. Con «Vista previa» se abre al lado la web de verdad, en celular, tableta o computadora, con lo que se está escribiendo: son las mismas páginas (`components/Inicio.tsx` y `components/NuestraFe.tsx`) dibujadas con el borrador en `/panel/vista`. Lo que cada quien cambia se guarda solo para esa persona (`mis_cambios`, con una copia en el aparato por si no hay señal) hasta que toca «Avisar a los demás»: entonces pasa al borrador del equipo y sale cuando un administrador lo publica. Cada publicación queda en el historial y se puede recuperar.

- Se puede instalar como app desde el menú de la persona o desde la entrada («Instalar la app»), y abre siempre en `/panel`. La web pública no ofrece instalarse. El manifiesto está en `app/panel.webmanifest`, y `public/panel-sw.js` solo pone una pantalla cuando no hay conexión: no guarda copias del panel. El nombre y el color están en `contenido/iglesia.ts`.
- Los permisos se aplican en la base de datos, no solo en la pantalla.
- Un editor no publica: con «Avisar a los demás» sus cambios pasan al equipo y les llega un aviso a los administradores para publicarlos y al resto del equipo para verlos. Publicar atiende todos los avisos, porque sale el borrador completo, y si el administrador tiene cambios suyos sin avisar, los pasa al equipo en el mismo paso.
- Si dos personas cambian cosas distintas, se juntan solas, aunque sean de la misma lista. Si cambian lo mismo de distinta forma, al avisar se elige qué queda (`contenido/campos.ts`).
- Cada parte dice en palabras lo que tiene de distinto: lo tuyo sin avisar, lo nuevo de otra persona o lo que falta publicar, en el índice, en la barra de abajo, en la lista de partes y, para Contenido, en el menú de secciones. Arriba de cada parte se ve qué cambió, quién y lo que dice la web, y lo tuyo se puede deshacer. Mientras se edita, el panel mira cada minuto si alguien avisó algo.
- Sin `supabase/migrations/20261225120000_borradores_propios.sql` el panel sigue como antes: todo se guarda en el borrador del equipo.
- Avisos: a cada quien le llega lo que le toca. A los administradores, lo que espera que publiquen (cambios de la web, publicaciones de Instagram y propuestas para la Reserva); a quien preparó algo, lo que pasó con eso (publicado, quitado sin publicar, programado, salió, aprobado); a los administradores y al autor, lo que no salió o un permiso de Meta por vencer; y a todo el equipo, cada actividad 5 días antes, con el diseño listo en Instagram. En el celular el logo de MIOB lleva el número y su menú abre la pantalla de avisos (`/panel/avisos`); en la computadora se ven en «Avisos» de la barra, y avisos iguales se juntan en uno. Nadie recibe aviso de lo que hizo. Los escribe la base de datos en el mismo momento en que pasa cada cosa (`notificaciones`), y la tarea de cada mañana añade los recordatorios. Se guardan dos meses.
- En «Qué me llega» cada quien activa los avisos en su teléfono o computadora y elige cuáles suenan, aunque el panel esté cerrado. En iPhone y iPad solo funciona con el panel instalado en la pantalla de inicio (iOS 16.4 o más nuevo). De 10 p. m. a 7 a. m. no suenan, y cada quien cambia ese horario. Usa Web Push, sin servicios de pago: el servidor cifra cada aviso para ese aparato (`servidor/telefono.ts`), lo entrega el servicio de avisos del propio navegador y la base mira cada minuto si hay alguno esperando. Necesita `VAPID_PUBLICA` y `VAPID_PRIVADA`, que se crean una sola vez con `npm run claves-avisos`, y ejecutar `supabase/migrations/20261224140000_notificaciones.sql`. Si las claves cambian, cada quien tiene que activar los avisos otra vez. No se manda nada por correo.
- En Historial, «Quién cambió qué» muestra quién cambió cada texto o foto, con lo que decía antes y la nota que dejó al avisar, quién publicó, y lo que se hizo en Diseños, Instagram, Reserva, Asistente y Equipo. Se puede ver por sección o por persona. Lo anota la base de datos en el mismo momento de avisar o publicar (`registro`), nadie puede editarlo y se borra al año. Lo que alguien escribe seguido en un mismo sitio cuenta como un solo cambio. Los cambios de cuentas solo los ve un administrador.
- Las fotos se preparan en el navegador: varios tamaños, con un peso máximo para cada uno y sin los datos de ubicación del celular.
- Los videos también: se elige el momento y el navegador los deja en MP4 vertical de hasta 12 segundos, sin sonido y de unos 2 MB ([Mediabunny](https://mediabunny.dev), WebCodecs).
- Se pueden agregar, ordenar y quitar ministerios (de 3 a 8). Hay diez colores recomendados, y cualquier otro se ajusta a la claridad e intensidad de la paleta para que el texto se lea.
- Si la base de datos no responde, la web sigue mostrando lo último publicado.
- En Asistente el equipo pide textos, ideas y etiquetas para Instagram (y, desde la propia publicación, su texto con «Ayúdame a escribir») a un modelo gratuito de [Gemini](https://ai.google.dev/gemini-api/docs) y, si no responde, a uno de [NVIDIA](https://build.nvidia.com). No se entrena nada: en cada pedido el servidor le pasa lo publicado en la web, el perfil que el equipo escribe ahí (cómo habla la iglesia, qué evita, lo que está pasando), las fechas especiales de los próximos días y las últimas publicaciones de Instagram como ejemplo de estilo. La IA nunca entra a la base de datos. El texto se ve mientras se escribe, y los registros de Vercel dicen cuánto tardó cada parte (solo tiempos, nunca lo escrito). Necesita `GEMINI_API_KEY`, `NVIDIA_API_KEY` o las dos. Los gratuitos se saturan a ratos (error 503): se prueban varios, y a los saturados se les pregunta una segunda vez. Los modelos se retiran a menudo: `IA_MODELOS` cambia los que prueba, separados por coma. Para usar otro servicio con el formato de OpenAI se ponen `IA_URL`, `IA_CLAVE` e `IA_MODELOS`, sin tocar el código. Los planes gratis pueden guardar lo que reciben y usarlo para mejorar sus productos (el de NVIDIA, además, es solo para pruebas), así que no se le mandan datos de personas.
- En cada texto de la web y en el de una publicación, la IA también ayuda sin salir de él: al seleccionar, con clic derecho sobre lo seleccionado o con «Usar IA». Da tres versiones que se prueban en la vista antes de usarlas; mientras se prueban no se guardan, y después se pueden deshacer. Qué se ofrece en cada clase de texto está en `contenido/retoques.ts`. Los versículos no se reescriben (solo sugiere citas) y la dirección, los horarios, los nombres y los enlaces no tienen IA. Aquí la IA recibe además lo que se lee en esa misma parte, aunque no esté publicado.
- Desde ese mismo menú se abre el asistente al lado, para conversar hasta que el texto quede bien. Lo que propone se pone con un botón en el último texto que se tocó, que queda marcado, y se puede deshacer. La conversación sigue al cambiar de parte o de página y se borra al recargar: no se guarda en la base de datos. Es la misma que se ve a todo lo ancho en la página Asistente, donde lo que sabe de la iglesia va aparte: en el celular es la otra parte de la barra de abajo, y en computadora, una columna a la derecha.
- La página Métricas muestra las visitas, de dónde llegan, qué ministerios se abren y qué tocan, hasta qué parte de Inicio bajan, cuánto se quedan (solo con la página a la vista, y deja de contar tras minuto y medio sin moverla), quién se va sin bajar ni tocar nada, a qué hora y qué días entran, desde qué país y si vuelven. Se guardan solo sumas por día, sin cookies ni datos de las personas. Para saber si vuelven, el navegador guarda la marca `oasis-vino`, que no dice quién es. El país lo da Vercel por la conexión y solo se guarda su código. Lo que se puede contar está en `contenido/medidas.ts`.
- El equipo no se cuenta en Métricas: al abrir el panel, el aparato recibe la cookie `oasis_equipo` (400 días, se renueva cada vez) y la web no cuenta sus visitas aunque se cierre la sesión. Para ver la web como un visitante cualquiera hay que usar una ventana privada.
- En Métricas está el código QR de los volantes: lleva a `/volante`, que abre Inicio y cuenta la visita como «Volante». Cada actividad tiene el suyo en `/volante/su-nombre`, para saber qué volante funcionó.
- Métricas empieza con un resumen en palabras y compara cada cifra con el período anterior del mismo largo. Además de los períodos fijos se pueden elegir otras fechas (hasta dos años), y los datos del período se descargan en CSV. Con menos de 20 visitas una cifra dice «Pocos datos» en vez de un porcentaje. Por cada actividad dice cuántas visitas la vieron, cuántas llegaron por su volante y cuánto cambiaron las visitas durante sus días frente a la semana antes. Las fechas propias, las comparaciones y las actividades necesitan `supabase/migrations/20261225210000_metricas_panel.sql`; sin ella la página se ve como antes.
- Las medidas nuevas necesitan `supabase/migrations/20261225160000_metricas_web.sql`. Sin ella la web sigue contando lo de antes y lo nuevo sale «Sin datos».
- En Reserva el equipo guarda fotos y frases aprobadas. Si pasan 7 días sin publicar, la web cambia sola una foto de la portada y una de las frases, que salen al azar al entrar. Lo revisa una tarea diaria de Vercel (`vercel.json`), solo en producción, y la base de datos comprueba que de verdad toca.
- En Instagram el equipo prepara publicaciones de hasta 10 fotos o un video, y un administrador las envía a la cuenta de la iglesia. Necesita `INSTAGRAM_TOKEN`, un permiso de la [API de Instagram](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-unified-login). El panel avisa dos semanas antes si va a vencer.
- Al publicar o programar se puede marcar «También en Facebook». Sale en la página después de salir en Instagram; si falla solo ahí, Instagram no se repite y queda un botón para intentarlo en Facebook durante 7 días. Usa `FACEBOOK_TOKEN` o, si no está, el mismo `INSTAGRAM_TOKEN`. El permiso necesita `pages_show_list`, `pages_read_engagement` y `pages_manage_posts`, y una sola página asignada. La app de Meta tiene que estar en modo activo: en modo desarrollo, lo publicado solo lo ven quienes tienen un rol en ella. Hace falta ejecutar `supabase/migrations/20261224130000_facebook.sql`.
- Primero se elige publicación, historia o reel. Las fotos salen tal como están o con un diseño que usa los textos, fotos y colores de la web, y el navegador crea la imagen final.
- A la foto de una historia se le puede poner un audio propio: el navegador junta los dos en un video vertical. La API de Instagram no permite usar su biblioteca de música en las historias.
- Todo se diseña dentro de Instagram, con un solo editor por capas ([Konva](https://konvajs.org), licencia MIT). Las plantillas se llenan solas con una actividad, una reunión o un versículo de la web, y cada texto, foto o franja se mueve, se agranda y se cambia con el dedo. El fondo puede ser liso, degradado o una foto borrosa; las fotos llevan forma, borde, luz y color, y los textos, ocho letras, sombra, contorno o un fondo detrás. Los colores de la iglesia van primero, pero se puede usar cualquiera. Las fotos se mueven arrastrando y se agrandan con las esquinas, con dos dedos o con la rueda. Trae cuatro logos (el de la web, con «Ministerio», solo la O y MIOB) a color, en blanco y en negro, y si nadie elige color va el que se lee sobre el fondo. Están en `contenido/logo.ts`, y los originales en SVG y PNG, en `marca/logo`. En Menú y pie se cambia el de la web y se agregan otras versiones. El diseño se guarda con la publicación: hasta que salga se puede volver a abrir y cambiar. También se descarga en JPG o PNG como cuadrado o como hoja carta para imprimir. Lo que el equipo guarda como plantilla queda para todos. Las de la iglesia están en `contenido/plantillas.ts`.
- Los archivos de Instagram son temporales. Mientras se arma la publicación no salen del navegador; al guardarla van a un cubo aparte (`instagram`), de donde Instagram los descarga. Cuando sale o se quita se borran y solo queda una miniatura. La tarea diaria recoge lo que lleve más de un día sin usarse. Si una foto también sirve para la web, se marca «Guardar también para la web» y va a Reserva.
- Una vez enviada, el servidor termina la publicación aunque se cierre el panel. Si algo la interrumpe, la retoma la tarea diaria o quien abra el panel.
- Un administrador puede programar el día y la hora. La base mira cada minuto si toca alguna (`pg_cron`) y llama a la web, que le pasa su dirección desde `SITIO` en `contenido/iglesia.ts`.

Sin configurar nada, la web funciona con `contenido/inicial.ts` y el panel queda apagado. Para probarlo en tu computadora necesitas Docker:

```bash
npm run base
npx supabase status
```

Copia `.env.example` como `.env.local`, pon la dirección y las dos claves que muestra el segundo comando, y crea tu cuenta:

```bash
npm run admin -- correo@ejemplo.com "Nombre Apellido"
npm run dev
```

`npm run pruebas` comprueba los permisos contra esa base local.

### Copia de seguridad

En Historial, un administrador descarga un ZIP con el contenido, la reserva, las publicaciones de Instagram, las plantillas de diseño, lo que sabe el asistente, las visitas y todo lo subido desde el panel. Para restaurarlo en una base nueva:

1. Ejecuta en ella los archivos de `supabase/migrations/`, en orden.
2. Pon su dirección y sus claves en `.env.local`.
3. Descomprime la copia y ejecuta `npm run restaurar -- carpeta-de-la-copia`.
4. Crea de nuevo las cuentas con `npm run admin` y el panel. La copia no las incluye.

## Licencia

El **código** está bajo la [licencia MIT](LICENSE).

Lo siguiente **no** está incluido en esa licencia y no se puede reutilizar sin permiso:

- Las fotos y los videos de `public/img/`, `public/video/` y `docs/`, que muestran a personas reales de la iglesia.
- Los logos de Oasis de Bendición y de la Iglesia de Dios.
- Los textos propios de la iglesia.

Las páginas de la Biblia 3D usan la Reina-Valera 1909, de dominio público. Mateo 28:16-20 es de la Reina-Valera 1960, © Sociedades Bíblicas en América Latina, 1960; renovado © Sociedades Bíblicas Unidas, 1988.

## English summary

Website for a church in San Cristóbal, Dominican Republic, built with Next.js, React and TypeScript as static pages. Its centerpiece is a 3D Bible that opens as you scroll and zooms in until Matthew 28:18-20 is readable. The book is fully procedural (geometry, leather, paper and typeset pages) and renders with Three.js in a Web Worker through `OffscreenCanvas`, so it stays off the main thread. Pages ship as complete HTML, and motion is layered on top.

The code is MIT licensed. Photos, videos, logos and church texts are not.

---

Diseño y desarrollo: [Yarbis Beltré](https://www.yarbis.work/)
