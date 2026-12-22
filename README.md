# Oasis de Bendición II

Web de la Iglesia Cristiana Evangélica Oasis de Bendición II, en Sabana Toro, San Cristóbal, República Dominicana. HTML, CSS y JavaScript sin framework ni compilación, con una Biblia 3D que se abre al bajar por la página.

**[Ver la web](https://oasis-de-bendicion.vercel.app)** · [English summary](#english-summary)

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

Lighthouse 13 en modo móvil, con un servidor local con compresión:

| | Antes | Después |
|---|---|---|
| Rendimiento | 64 a 73 | 92 y 93 |
| Accesibilidad | 92 | 100 |
| Buenas prácticas | 100 | 100 |
| SEO | 100 | 100 |

Son 3 mediciones antes y 2 después. El cambio que más pesó fue dejar de preparar la Biblia 3D durante la carga. También ayudaron las fotos más pequeñas para celular y las letras que ya no bloquean la página.

## Tecnologías

- HTML, CSS y JavaScript, sin paso de compilación
- [Three.js](https://threejs.org) r128 para la Biblia
- [GSAP](https://gsap.com) con ScrollTrigger, y [Lenis](https://github.com/darkroomengineering/lenis) para el scroll suave
- Geist y EB Garamond
- Vercel

## Estructura

| Archivo | Qué hace |
|---|---|
| `index.html` | Inicio: portada, reuniones, Mateo 28, ministerios y pastores |
| `fe.html` | Nuestra fe: misión, visión, valores, credo y principios |
| `site.css` | Estilos compartidos |
| `fx.js` | Efectos de scroll, títulos y menú |
| `bible.js` | Une el scroll con la Biblia 3D |
| `biblia3d.js` | Escena 3D: libro, texturas, páginas y cámara |
| `biblia-texto.js` | Texto de las páginas |
| `vercel.json` | Caché y cabeceras de seguridad |

## Verla en tu computadora

```bash
git clone https://github.com/Yarbisbeme/oasis-de-bendicion.git
cd oasis-de-bendicion
python -m http.server 5178
```

Luego abre http://localhost:5178. Hace falta un servidor porque la Biblia corre en un worker, que no funciona abriendo el archivo directamente.

## Licencia

El **código** está bajo la [licencia MIT](LICENSE).

Lo siguiente **no** está incluido en esa licencia y no se puede reutilizar sin permiso:

- Las fotos y los videos de `img/`, `video/` y `docs/`, que muestran a personas reales de la iglesia.
- Los logos de Oasis de Bendición y de la Iglesia de Dios.
- Los textos propios de la iglesia.

Las páginas de la Biblia 3D usan la Reina-Valera 1909, de dominio público. Mateo 28:16-20 es de la Reina-Valera 1960, © Sociedades Bíblicas en América Latina, 1960; renovado © Sociedades Bíblicas Unidas, 1988.

## English summary

Website for a church in San Cristóbal, Dominican Republic, built with plain HTML, CSS and JavaScript and no build step. Its centerpiece is a 3D Bible that opens as you scroll and zooms in until Matthew 28:18-20 is readable. The book is fully procedural (geometry, leather, paper and typeset pages) and renders with Three.js in a Web Worker through `OffscreenCanvas`, so it stays off the main thread. In local Lighthouse mobile runs it scores 92 to 93 for performance and 100 for accessibility, best practices and SEO.

The code is MIT licensed. Photos, videos, logos and church texts are not.

---

Diseño y desarrollo: [Yarbis Beltré](https://www.yarbis.work/)
