import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Prerender de tarjetas Open Graph para las rutas públicas de compartir.
 *
 * Genera un index.html estático por ruta (resena/:id, lista/:nombre y
 * usuario/:nombre) copiando el HTML de Vite y sustituyendo sus metadatos
 * sociales. El cuerpo sigue siendo la SPA: los rastreadores sociales leen las
 * etiquetas OG del HTML sin ejecutar JavaScript y el navegador arranca React
 * con la ruta real.
 *
 * Los datos salen de los endpoints públicos /api/resenas y
 * /api/compartir/listas. Si la API no está disponible durante el build, el
 * script avisa y termina con éxito: el build y la SPA siguen funcionando y se
 * conserva el 404.html genérico.
 */

const DIRECTORIO_SCRIPT = dirname(fileURLToPath(import.meta.url));
const DIRECTORIO_DIST = resolve(DIRECTORIO_SCRIPT, '..', 'dist');
const ARCHIVO_INDEX = join(DIRECTORIO_DIST, 'index.html');

const API_BASES = (
  process.env.PRERENDER_API_URL || process.env.VITE_API_URL
    ? [process.env.PRERENDER_API_URL || process.env.VITE_API_URL]
    : [
        'https://gameboxd-2nio.onrender.com/api',
        'https://p01--gameboxd--g8wgdjwpxknm.code.run/api',
      ]
)
  .map((base) => String(base).replace(/\/+$/, ''))
  .filter(Boolean);

const SITE_URL = (() => {
  const valor = process.env.PRERENDER_SITE_URL || 'https://lepipae.github.io/GameBoXD/';
  return valor.endsWith('/') ? valor : `${valor}/`;
})();

const IMAGEN_POR_DEFECTO = `${SITE_URL}img/og-image.jpg`;
const IMAGEN_ALT_POR_DEFECTO =
  'Logotipo de GameBoXD sobre fondo oscuro con el texto: descubre, puntúa y comparte videojuegos.';

function escapeHtml(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function recortarTexto(texto, maximo = 160) {
  const limpio = String(texto ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (limpio.length <= maximo) return limpio;
  return `${limpio.slice(0, maximo - 1).trimEnd()}…`;
}

function esUrlImagen(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function segmentoSeguro(nombre) {
  const limpio = String(nombre ?? '').trim();
  if (!limpio || limpio === '.' || limpio === '..' || /[\/\\\0]/.test(limpio)) {
    return null;
  }
  return limpio;
}

async function obtenerJson(ruta) {
  const peticiones = API_BASES.map(async (base) => {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 12000);
    try {
      const respuesta = await fetch(`${base}${ruta}`, {
        signal: controlador.signal,
        headers: { Accept: 'application/json' },
      });
      if (!respuesta.ok) {
        throw new Error(`HTTP ${respuesta.status} en ${base}${ruta}`);
      }
      return await respuesta.json();
    } finally {
      clearTimeout(temporizador);
    }
  });
  return Promise.any(peticiones);
}

function renderMetaTags({ title, description, url, image, imageAlt, type }) {
  return [
    `<meta name="description" content="${escapeHtml(description)}" data-seo />`,
    `<link rel="canonical" href="${escapeHtml(url)}" data-seo />`,
    `<meta property="og:type" content="${escapeHtml(type)}" data-seo />`,
    `<meta property="og:title" content="${escapeHtml(title)}" data-seo />`,
    `<meta property="og:description" content="${escapeHtml(description)}" data-seo />`,
    `<meta property="og:url" content="${escapeHtml(url)}" data-seo />`,
    `<meta property="og:image" content="${escapeHtml(image)}" data-seo />`,
    `<meta property="og:image:alt" content="${escapeHtml(imageAlt)}" data-seo />`,
    `<meta name="twitter:card" content="summary_large_image" data-seo />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" data-seo />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" data-seo />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" data-seo />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}" data-seo />`,
  ].join('\n    ');
}

function renderHtml(plantilla, meta) {
  let html = plantilla.replace(
    /<title\b[^>]*>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(meta.title)}</title>`,
  );
  // Quita las etiquetas SEO de la portada (marcadas con data-seo en index.html)
  // para que no queden duplicadas junto a las de esta ruta.
  html = html.replace(/[ \t]*<meta\b[^>]*\bdata-seo\b[^>]*>\s*/gi, '');
  html = html.replace(/[ \t]*<link\b[^>]*\bdata-seo\b[^>]*>\s*/gi, '');
  if (!html.includes('</head>')) {
    throw new Error('La plantilla de dist/index.html no tiene </head>');
  }
  return html.replace('</head>', `    ${renderMetaTags(meta)}\n  </head>`);
}

async function escribirRuta(partes, html) {
  const directorio = join(DIRECTORIO_DIST, ...partes);
  await mkdir(directorio, { recursive: true });
  await writeFile(join(directorio, 'index.html'), html, 'utf8');
}

async function existeIndex() {
  try {
    await access(ARCHIVO_INDEX, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function tarjetaResena(resena, plantilla) {
  const entrada = resena?.entrada;
  const juego = resena?.juego;
  const autor = resena?.autor;
  const id = Number(entrada?.miId);
  const texto = String(entrada?.resenya ?? '').trim();
  if (!Number.isFinite(id) || id <= 0 || !texto || !juego?.nombre) {
    return null;
  }

  const autorNombre = autor?.nombre || 'Usuario Anónimo';
  const juegoNombre = String(juego.nombre);
  const nota = Number(entrada.nota);
  const notaTexto = Number.isFinite(nota) ? nota.toFixed(1) : '0.0';
  const excerpt = recortarTexto(texto, 150);
  const title = `${juegoNombre} — reseña de ${autorNombre} | GameBoXD`;
  const description = `${autorNombre} puntuó ${juegoNombre} con ${notaTexto}/10: «${excerpt}»`;
  const url = `${SITE_URL}resena/${encodeURIComponent(String(id))}`;
  const image = esUrlImagen(juego.urlImagen) ? juego.urlImagen.trim() : IMAGEN_POR_DEFECTO;
  const imageAlt = image === IMAGEN_POR_DEFECTO ? IMAGEN_ALT_POR_DEFECTO : `Portada de ${juegoNombre}`;

  return {
    partes: ['resena', String(id)],
    html: renderHtml(plantilla, { title, description, url, image, imageAlt, type: 'article' }),
  };
}

function tarjetasLista(lista, plantilla) {
  const nombre = String(lista?.usuario?.nombre ?? '').trim();
  const segmento = segmentoSeguro(nombre);
  if (!segmento) return [];

  const total = Number(lista?.totalJuegos) || 0;
  const horas = Number(lista?.horasJugadas) || 0;
  const juegoTexto = total === 1 ? 'juego' : 'juegos';
  const horaTexto = horas === 1 ? 'hora' : 'horas';
  const description =
    total === 0
      ? `${nombre} todavía no ha añadido juegos a su lista en GameBoXD.`
      : `Descubre la lista de ${nombre} en GameBoXD: ${total} ${juegoTexto} y ${horas} ${horaTexto} registradas.`;
  const image = esUrlImagen(lista?.portada) ? lista.portada.trim() : IMAGEN_POR_DEFECTO;
  const imageAlt =
    image === IMAGEN_POR_DEFECTO
      ? IMAGEN_ALT_POR_DEFECTO
      : `Portada de un juego de la lista de ${nombre}`;
  const encoded = encodeURIComponent(nombre);
  const base = { description, image, imageAlt, type: 'profile' };

  return [
    {
      partes: ['lista', segmento],
      html: renderHtml(plantilla, {
        ...base,
        title: `Lista de ${nombre} | GameBoXD`,
        url: `${SITE_URL}lista/${encoded}`,
      }),
    },
    {
      partes: ['usuario', segmento],
      html: renderHtml(plantilla, {
        ...base,
        title: `Perfil de ${nombre} | GameBoXD`,
        url: `${SITE_URL}usuario/${encoded}`,
      }),
    },
  ];
}

async function main() {
  if (!(await existeIndex())) {
    throw new Error(`No existe ${ARCHIVO_INDEX}; ejecuta vite build antes del prerender`);
  }
  const plantilla = await readFile(ARCHIVO_INDEX, 'utf8');
  const [resenasResultado, listasResultado] = await Promise.allSettled([
    obtenerJson('/resenas'),
    obtenerJson('/compartir/listas'),
  ]);

  const resenas =
    resenasResultado.status === 'fulfilled' && Array.isArray(resenasResultado.value)
      ? resenasResultado.value
      : [];
  if (resenasResultado.status === 'rejected') {
    console.warn('[prerender] No se pudo obtener /resenas:', resenasResultado.reason?.message ?? resenasResultado.reason);
  }

  const listas =
    listasResultado.status === 'fulfilled' && Array.isArray(listasResultado.value)
      ? listasResultado.value
      : [];
  if (listasResultado.status === 'rejected') {
    console.warn(
      '[prerender] No se pudo obtener /compartir/listas:',
      listasResultado.reason?.message ?? listasResultado.reason,
    );
  }

  let totalResenas = 0;
  for (const resena of resenas) {
    const tarjeta = tarjetaResena(resena, plantilla);
    if (!tarjeta) continue;
    await escribirRuta(tarjeta.partes, tarjeta.html);
    totalResenas += 1;
  }

  let totalListas = 0;
  for (const lista of listas) {
    for (const tarjeta of tarjetasLista(lista, plantilla)) {
      await escribirRuta(tarjeta.partes, tarjeta.html);
      totalListas += 1;
    }
  }

  console.log(
    `[prerender] HTML con Open Graph generado: ${totalResenas} reseñas, ${totalListas} rutas de lista/perfil`,
  );
}

main().catch((error) => {
  console.error('[prerender] Error inesperado:', error);
  process.exitCode = 1;
});
