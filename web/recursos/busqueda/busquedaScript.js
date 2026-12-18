/**
 * Script para controlar la lógica de búsqueda y renderizado de resultados en busqueda.html.
 *
 * La búsqueda y la paginación las resuelve el backend:
 * `GET /api/videojuegos/pagina?q=&tag=&dev=&page=&size=` devuelve solo los
 * juegos de la página pedida, ya filtrados y con los campos de tarjeta. El
 * navegador deja de descargar el catálogo completo para filtrarlo en cliente.
 *
 * Se mantiene compatibilidad con respuestas antiguas (array completo +
 * cabecera `X-Total-Count` o array sin paginar) para no romper si el frontend
 * se sirve antes de que el backend esté desplegado.
 */

/** Número de juegos que se solicitan y muestran por página. */
export const PAGE_SIZE = 24;

// Estado de paginación (expósito para pruebas).
export let page = 0;
export let size = PAGE_SIZE;
export let totalPages = 1;

// Caché acumulativa de videojuegos ya traídos. Crece con cada "Cargar más"
// en lugar de recargar el catálogo entero.
let cacheJuegos = [];

// Parámetros de la última búsqueda (para reintentos y búsquedas posteriores).
let ultimaBusqueda = { query: '', tag: '', dev: '', devName: '' };

// Total de coincidencias según el backend (null mientras no lo diga).
let totalResultados = null;

// true cuando el backend ya filtró y paginó los resultados (no hay que
// re-filtrar en cliente, sobre todo con búsqueda por relevancia).
let respuestaPaginada = false;

let cargando = false;

const { tieneUrlImagen, aplicarImagenResponsiva } = window.GameBoXDImagenes;

function iniciar() {
    inicializarBusqueda();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
} else {
    iniciar();
}

/**
 * Inicializa el buscador: obtiene los parámetros de la URL, configura los elementos del DOM y
 * desencadena la carga inicial de los juegos (página 0).
 */
export function inicializarBusqueda() {
    const params = new URLSearchParams(window.location.search);
    const query = params.get('q') || '';
    const tag = params.get('tag') || '';
    const dev = params.get('dev') || '';
    const devName = params.get('devName') || '';

    // Reiniciar paginación para esta búsqueda.
    page = 0;
    cacheJuegos = [];
    totalPages = 1;
    respuestaPaginada = false;
    ultimaBusqueda = { query, tag, dev, devName };

    // Elementos del DOM
    const searchInput = document.getElementById('search-input-field');
    const searchBtn = document.getElementById('btn-buscar');
    const btnMas = document.getElementById('btn-cargar-mas');

    // Pre-rellenar el input con la búsqueda actual
    if (searchInput) {
        if (tag || dev) {
            searchInput.value = '';
        } else {
            searchInput.value = query;
        }
        searchInput.focus();
    }

    // Configurar event listeners para búsquedas interactivas en la misma página
    if (searchInput) {
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                realizarBusquedaInteractiva(searchInput.value.trim());
            }
        });
    }

    if (searchBtn && searchInput) {
        searchBtn.addEventListener('click', () => {
            realizarBusquedaInteractiva(searchInput.value.trim());
        });
    }

    // Botón "Cargar más": solicita la página siguiente y la añade a la cuadrícula.
    // Se usan los parámetros de la última búsqueda, no los de la URL inicial:
    // tras una búsqueda interactiva la URL cambia pero este listener no se recrea.
    if (btnMas) {
        btnMas.addEventListener('click', () => {
            const { query: q, tag: t, dev: d, devName: dn } = ultimaBusqueda;
            cargarMas(q, t, d, dn);
        });
    }

    // Cargar la primera página y aplicar el filtro inicial.
    cargarYFiltrarJuegos(query, tag, dev, devName);

    // Escuchar el evento de retroceso/avance del navegador para mantener sincronizados los resultados
    window.addEventListener('popstate', () => {
        const nuevosParams = new URLSearchParams(window.location.search);
        const nuevaQuery = nuevosParams.get('q') || '';
        const nuevoTag = nuevosParams.get('tag') || '';
        const nuevoDev = nuevosParams.get('dev') || '';
        const nuevoDevName = nuevosParams.get('devName') || '';
        if (searchInput) {
            if (nuevoTag || nuevoDev) {
                searchInput.value = '';
            } else {
                searchInput.value = nuevaQuery;
            }
        }
        cargarYFiltrarJuegos(nuevaQuery, nuevoTag, nuevoDev, nuevoDevName, 0, true);
    });
}

/**
 * Solicita la página siguiente y la añade a los resultados ya mostrados
 * (usado por el botón "Cargar más").
 *
 * @param {string} query - Término de búsqueda.
 * @param {string} tag - Etiqueta para filtrar opcionalmente.
 * @param {string} dev - ID de desarrolladora para filtrar opcionalmente.
 * @param {string} devName - Nombre de desarrolladora para filtrar opcionalmente.
 */
export function cargarMas(query, tag, dev, devName) {
    if (cargando || page + 1 >= totalPages) {
        return;
    }
    cargarYFiltrarJuegos(query, tag, dev, devName, page + 1, false);
}

/**
 * Carga una página de juegos de la API y aplica el filtrado sobre la caché
 * acumulada. Cuando `reiniciar` es true (nueva búsqueda) se vacía la caché y
 * se solicita la página 0.
 *
 * @param {string} query - Término de búsqueda inicial.
 * @param {string} tag - Etiqueta para filtrar opcionalmente.
 * @param {string} dev - ID de desarrolladora para filtrar opcionalmente.
 * @param {string} devName - Nombre de desarrolladora para filtrar opcionalmente.
 * @param {number} [pagina] - Página a solicitar (por defecto la actual).
 * @param {boolean} [reiniciar] - Si true, reinicia la paginación y la caché.
 */
export async function cargarYFiltrarJuegos(query, tag, dev, devName, pagina = page, reiniciar = false) {
    if (reiniciar) {
        page = 0;
        cacheJuegos = [];
        totalPages = 1;
        totalResultados = null;
        respuestaPaginada = false;
    }

    if (cargando) {
        return;
    }

    pagina = Number.isInteger(pagina) ? pagina : page;
    page = pagina;
    ultimaBusqueda = { query, tag, dev, devName };
    cargando = true;

    const loader = document.getElementById('search-loader');
    const grid = document.getElementById('results-grid');
    const btnMas = document.getElementById('btn-cargar-mas');

    if (reiniciar) {
        if (loader) loader.style.display = 'flex';
        if (grid) grid.style.display = 'none';
        if (btnMas) btnMas.style.display = 'none';
    }
    if (btnMas) btnMas.disabled = true;

    const API_URL = `${GameBoXDApi.BASE_URL}/videojuegos/pagina`;
    const parametros = new URLSearchParams({ page: String(page), size: String(size) });
    if (query && query.trim()) {
        parametros.set('q', query.trim());
    }
    if (tag) {
        parametros.set('tag', tag);
    }
    if (dev && !Number.isNaN(parseInt(dev, 10))) {
        parametros.set('dev', String(parseInt(dev, 10)));
    }
    const url = `${API_URL}?${parametros.toString()}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error('Error al conectar con la base de datos de videojuegos');
        }
        const datos = await response.json();

        // Cabecera con el total de juegos (la simulan las pruebas; un backend
        // con paginación real la enviaría junto al array de la página).
        const cabeceraTotal = response.headers?.get?.('X-Total-Count');

        let juegosPagina;
        if (Array.isArray(datos)) {
            if (cabeceraTotal) {
                // Backend con paginación real: `datos` ya es el segmento de
                // esta página; el total viene en la cabecera.
                juegosPagina = datos;
                const totalCabecera = parseInt(cabeceraTotal, 10);
                totalPages = Math.ceil(totalCabecera / size) || 1;
                if (!Number.isNaN(totalCabecera)) {
                    totalResultados = totalCabecera;
                }
                respuestaPaginada = true;
            } else {
                // Backend sin paginación todavía: devuelve el catálogo completo.
                // El frontend se queda con el segmento de esta página y calcula
                // el total de páginas por cliente.
                const desde = page * size;
                juegosPagina = datos.slice(desde, desde + size);
                totalPages = Math.ceil(datos.length / size) || 1;
                respuestaPaginada = false;
            }
        } else {
            // Respuesta paginada del backend: { content, totalElements, totalPages }.
            juegosPagina = datos.content || [];
            totalPages = datos.totalPages ?? 1;
            if (typeof datos.totalElements === 'number') {
                totalResultados = datos.totalElements;
            }
            respuestaPaginada = true;
        }

        // Filtrar juegos inválidos (sin nombre o imagen) antes de acumularlos.
        const juegosValidos = filtrarJuegosValidos(juegosPagina);

        // Evitar duplicados si el backend ignora `page` y repite juegos.
        const idsExistentes = new Set(cacheJuegos.map((juego) => juego.miId));
        cacheJuegos.push(...juegosValidos.filter((juego) => !idsExistentes.has(juego.miId)));

        filtrarYRenderizar(query, tag, dev, devName);
        actualizarBotonCargarMas();
    } catch (error) {
        if (loader) loader.style.display = 'none';
        if (grid) grid.style.display = 'grid';
        mostrarErrorConPistachos(error, () =>
            cargarYFiltrarJuegos(query, tag, dev, devName, 0, true),
        );
    } finally {
        cargando = false;
        actualizarBotonCargarMas();
    }
}

/**
 * Actualiza la visibilidad y estado del botón "Cargar más" según las páginas restantes.
 */
export function actualizarBotonCargarMas() {
    const contenedor = document.getElementById('contenedor-cargar-mas');
    const btnMas = document.getElementById('btn-cargar-mas');
    if (!contenedor || !btnMas) {
        return;
    }

    const hayMasPaginas = page + 1 < totalPages;
    contenedor.style.display = hayMasPaginas ? '' : 'none';
    btnMas.disabled = !hayMasPaginas;
    btnMas.textContent = hayMasPaginas ? 'Cargar más' : 'No hay más juegos';
}

/**
 * Filtra el array de juegos para descartar aquellos que no tengan nombre o imagen.
 *
 * @param {Object[]} juegos - Array de videojuegos devuelto por la API (o una página).
 * @returns {Object[]} Array de videojuegos válidos.
 */
export function filtrarJuegosValidos(juegos) {
    return juegos.filter(juego =>
        juego.nombre && juego.nombre.trim() !== '' &&
        tieneUrlImagen(juego.urlImagen)
    );
}

/**
 * Filtra localmente los juegos en caché acumulada y los renderiza en la cuadrícula.
 *
 * @param {string} query - Término de búsqueda.
 * @param {string} tag - Etiqueta opcional para filtrar.
 * @param {string} dev - ID de desarrolladora opcional para filtrar.
 * @param {string} devName - Nombre de desarrolladora opcional para filtrar.
 */
export function filtrarYRenderizar(query, tag, dev, devName) {
    const loader = document.getElementById('search-loader');
    const grid = document.getElementById('results-grid');
    const infoText = document.getElementById('results-info-text');

    if (loader) loader.style.display = 'none';
    if (grid) grid.style.display = 'grid';

    let juegosFiltrados = [];

    if (respuestaPaginada) {
        // El backend ya filtró y ordenó por relevancia: no se re-filtra en el
        // cliente porque un resultado válido (varias palabras, orden por score)
        // puede no contener la consulta literal.
        juegosFiltrados = cacheJuegos;
    } else if (dev) {
        const devIdInt = parseInt(dev);
        juegosFiltrados = cacheJuegos.filter(juego =>
            parseInt(juego.idDesarrolladora) === devIdInt
        );
    } else if (tag) {
        const tagLimpia = tag.trim().toLowerCase();
        juegosFiltrados = cacheJuegos.filter(juego =>
            juego.tags && juego.tags.some(t => t.toLowerCase() === tagLimpia)
        );
    } else {
        const queryLimpia = query.trim().toLowerCase();
        // Filtrado: coincidencia parcial case-insensitive del título del videojuego
        juegosFiltrados = cacheJuegos.filter(juego =>
            juego.nombre.toLowerCase().includes(queryLimpia)
        );
    }

    // Actualizar texto informativo de resultados
    if (infoText) {
        // Con paginación real en el servidor, la caché local solo contiene las
        // páginas ya pedidas: el total de coincidencias lo da el backend.
        const encontrados = totalResultados ?? juegosFiltrados.length;
        if (dev) {
            infoText.innerHTML = `Juegos desarrollados por "<span>${escapeHTML(devName || 'Desarrolladora')}</span>" (${encontrados} encontrados)`;
        } else if (tag) {
            infoText.innerHTML = `Juegos con la etiqueta "<span>${escapeHTML(tag)}</span>" (${encontrados} encontrados)`;
        } else if (query.trim()) {
            infoText.innerHTML = `Resultados para "<span>${escapeHTML(query)}</span>" (${encontrados} encontrados)`;
        } else {
            infoText.innerHTML = `Todos los videojuegos (${encontrados})`;
        }
    }

    // Vaciar resultados anteriores antes de renderizar la caché acumulada filtrada.
    if (grid) {
        grid.innerHTML = '';

        if (juegosFiltrados.length === 0) {
            // Mostrar pantalla de sin resultados
            grid.style.display = 'block'; // Para centrar el contenedor de no resultados
            let searchLabel = query;
            if (dev) {
                searchLabel = `desarrolladora: ${devName || dev}`;
            } else if (tag) {
                searchLabel = `etiqueta: ${tag}`;
            }
            grid.appendChild(crearVistaSinResultados(searchLabel));
        } else {
            grid.style.display = 'grid';
            juegosFiltrados.forEach(juego => {
                const tarjeta = crearTarjetaJuego(juego);
                grid.appendChild(tarjeta);
            });
        }
    }
}

/**
 * Crea el nodo HTML correspondiente a una tarjeta de videojuego.
 *
 * @param {Object} juego - Datos del videojuego.
 * @returns {HTMLElement} Nodo HTML de la tarjeta de juego.
 */
export function crearTarjetaJuego(juego) {
    const enlace = document.createElement('a');
    enlace.href = `detalleJuego.html?id=${juego.miId}`;
    enlace.className = 'game-search-card';
    enlace.title = juego.nombre;

    // Contenedor de la imagen
    const imgContainer = document.createElement('div');
    imgContainer.className = 'card-img-container';

    const img = document.createElement('img');
    // La rejilla mide `minmax(180px, 1fr)` y baja a `minmax(140px, 1fr)` por
    // debajo de 768 px, así que una tarjeta se pinta entre 134 y 178 CSS px.
    // Pedir siempre 300 era 1,7x-2,2x de sobremuestreo: las 24 portadas pasan
    // de 894 KB a 430 KB (-52%) en un monitor normal, y una pantalla retina
    // sigue recibiendo 300, exactamente lo mismo que antes.
    aplicarImagenResponsiva(img, juego.urlImagen, null, [200, 300], '180px');
    img.alt = juego.nombre;
    // Las tarjetas de la rejilla no son el LCP: se cargan por debajo del pliegue.
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.setAttribute('fetchpriority', 'low');

    imgContainer.appendChild(img);

    // Título del juego
    const titulo = document.createElement('div');
    titulo.className = 'game-card-title';
    const tituloTexto = document.createElement('span');
    tituloTexto.textContent = juego.nombre;
    titulo.appendChild(tituloTexto);

    enlace.appendChild(imgContainer);
    enlace.appendChild(titulo);

    return enlace;
}

/**
 * Realiza una búsqueda actualizando la URL de forma fluida (sin recargar la página)
 * y volviendo a la página 0 de resultados.
 *
 * @param {string} query - Término de búsqueda.
 */
export function realizarBusquedaInteractiva(query) {
    const nuevaUrl = `${window.location.pathname}?q=${encodeURIComponent(query)}`;
    window.history.pushState({ path: nuevaUrl }, '', nuevaUrl);

    cargarYFiltrarJuegos(query, '', '', '', 0, true);
}

/**
 * Crea la interfaz de "No se encontraron resultados" de manera premium y amigable.
 *
 * @param {string} query - Término de búsqueda fallido.
 * @returns {HTMLElement} Nodo HTML con el mensaje.
 */
export function crearVistaSinResultados(query) {
    const contenedor = document.createElement('div');
    contenedor.className = 'no-results-container';

    const img = document.createElement('img');
    img.src = 'recursos/img/search-empty.svg';
    img.className = 'no-results-img';
    img.alt = 'Sin resultados';

    const titulo = document.createElement('h3');
    titulo.textContent = 'No se encontraron resultados';

    const descripcion = document.createElement('p');
    descripcion.innerHTML = `No pudimos encontrar ningún videojuego que coincida con "<span>${escapeHTML(query)}</span>". Revisa la ortografía o intenta con palabras más generales.`;

    const botonLimpiar = document.createElement('button');
    botonLimpiar.className = 'clear-search-btn';
    botonLimpiar.textContent = 'Ver todos los videojuegos';
    botonLimpiar.type = 'button';
    botonLimpiar.addEventListener('click', () => {
        const searchInput = document.getElementById('search-input-field');
        if (searchInput) searchInput.value = '';
        realizarBusquedaInteractiva('');
    });

    contenedor.appendChild(img);
    contenedor.appendChild(titulo);
    contenedor.appendChild(descripcion);
    contenedor.appendChild(botonLimpiar);

    return contenedor;
}

/**
 * Escapa caracteres HTML para evitar ataques XSS al inyectar texto del usuario.
 *
 * @param {string} str - Cadena de texto a escapar.
 * @returns {string} Cadena de texto sanitizada.
 */
export function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Muestra el overlay de error de la marca GameBoXD (pistachos) sin usar
 * alert(). Acepta un callback opcional `reintentar` que se dispara al hacer
 * clic en el botón "Reintentar" del overlay.
 *
 * @param {Error} error - Objeto de error capturado.
 * @param {Function} [reintentar] - Callback ejecutado al pulsar "Reintentar".
 */
export function mostrarErrorConPistachos(error, reintentar) {
    console.error('Error fetching video games:', error);

    const mensaje = error && typeof error.message === 'string' ? error.message : 'Error al conectar con la base de datos de videojuegos';
    const mensajeAmigable = `${mensaje}. Inténtalo más tarde`;

    // Evitar acumular overlays si el error se repite (Reintentar).
    const previo = document.getElementById('error-pistachos-overlay');
    if (previo) previo.remove();

    // Fondo oscuro a pantalla completa
    const errorOverlay = document.createElement('div');
    errorOverlay.id = 'error-pistachos-overlay';
    errorOverlay.style.position = 'fixed';
    errorOverlay.style.top = '0';
    errorOverlay.style.left = '0';
    errorOverlay.style.width = '100vw';
    errorOverlay.style.height = '100vh';
    errorOverlay.style.backgroundColor = 'rgba(0, 0, 0, 0.95)';
    errorOverlay.style.display = 'flex';
    errorOverlay.style.flexDirection = 'column';
    errorOverlay.style.justifyContent = 'center';
    errorOverlay.style.alignItems = 'center';
    errorOverlay.style.zIndex = '9999';
    errorOverlay.style.textAlign = 'center';
    errorOverlay.style.color = '#F8FAFC';
    errorOverlay.style.padding = '24px';

    // Imagen divertida de los pistachos
    const errorImg = document.createElement('img');
    errorImg.src = 'recursos/img/error-pistachos.svg';
    errorImg.style.maxWidth = '90%';
    errorImg.style.maxHeight = '60vh';
    errorImg.style.borderRadius = '20px';
    errorImg.style.boxShadow = '0 0 50px rgba(255, 0, 0, 0.5)';
    errorImg.style.marginBottom = '16px';

    // Mensaje amigable
    const mensajeEl = document.createElement('p');
    mensajeEl.style.fontSize = '18px';
    mensajeEl.style.fontWeight = '700';
    mensajeEl.style.margin = '0 0 20px';
    mensajeEl.textContent = mensajeAmigable;

    // Botón para reintentar la petición
    const botonReintentar = document.createElement('button');
    botonReintentar.type = 'button';
    botonReintentar.textContent = 'Reintentar';
    botonReintentar.style.background = '#FF4B00';
    botonReintentar.style.color = '#0B0B0C';
    botonReintentar.style.border = 'none';
    // 13 px vertical + línea de texto ~14 px ≈ 40 px de diana táctil
    botonReintentar.style.padding = '13px 26px';
    botonReintentar.style.borderRadius = '2px';
    botonReintentar.style.fontWeight = '800';
    botonReintentar.style.textTransform = 'uppercase';
    botonReintentar.style.letterSpacing = '0.1em';
    botonReintentar.style.fontSize = '12px';
    botonReintentar.style.cursor = 'pointer';
    botonReintentar.addEventListener('click', () => {
        if (typeof reintentar === 'function') {
            reintentar();
        }
    });

    errorOverlay.appendChild(errorImg);
    errorOverlay.appendChild(mensajeEl);
    errorOverlay.appendChild(botonReintentar);
    document.body.appendChild(errorOverlay);
}
