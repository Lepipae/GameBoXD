/**
 * Direcciones de la API de GameBoXD.
 *
 * La petición se corre contra dos URLs en paralelo y se queda con la primera
 * que responda (gana la "carrera"). Si ambas fallan, se usa la primaria.
 *
 * URL primaria:      https://gameboxd-2nio.onrender.com/api
 * URL alternativa:   https://p01--gameboxd--g8wgdjwpxknm.code.run/api
 *
 * Nota: el anterior intento de interceptar window.fetch causaba errores TLS
 * duplicados por certificados que no cuadraban. Esta versión usa una wrapper
 * que construye ambas URLs (primaria + alternativa) y usa Promise.race para
 * quedarse con la primera respuesta que complete, sin importar si fue éxito
 * o error. La fetch original se usa solo si ninguna de las dos URLs coincide.
 */
(function () {
    const BASE_URL_PRIMARIO = 'https://gameboxd-2nio.onrender.com/api';
    const BASE_URL_ALTERNANTE = 'https://p01--gameboxd--g8wgdjwpxknm.code.run/api';

    // Guardar la fetch original para usarla como fallback
    const fetchOriginal = window.fetch.bind(window);

    // Función de fetch que corre ambas URLs y se queda con la primera que responda
    window.fetch = function (...args) {
        const urlArg = args[0];
        // Si el primer argumento es un string, es la URL completa
        // Si es un objeto Request, obtener la URL de él
        const url = typeof urlArg === 'string' ? urlArg : (urlArg && urlArg.url) || '';

        // Determinar si esta petición debe participar en la carrera
        // Checkea si la URL coincide con alguna de las bases conocidas
        const esUrlPrimaria = typeof url === 'string' && url.startsWith(BASE_URL_PRIMARIO);
        const esUrlAlternate = typeof url === 'string' && url.startsWith(BASE_URL_ALTERNANTE);

        // Si la petición apunta a una de las dos URLs base, correr la carrera
        if (esUrlPrimaria || esUrlAlternate) {
            // Extraer el path después de la base URL (el replace deja el slash inicial)
            const path = esUrlPrimaria ? url.slice(BASE_URL_PRIMARIO.length) : url.slice(BASE_URL_ALTERNANTE.length);

            // Construir las URLs completas de competencia
            const urlPrimariaCompleta = BASE_URL_PRIMARIO + path;
            const urlAlternateCompleta = BASE_URL_ALTERNANTE + path;

            // Usar la fetch original para evitar recursión infinita.
            // Promise.any: la primera respuesta exitosa gana; un fallo rápido no
            // tapa una respuesta más lenta que sí llega. Solo falla si ambas fallan.
            const pedir = (urlDestino) => {
                if (typeof urlArg === 'string') {
                    return fetchOriginal(urlDestino, args[1]);
                }
                // Request: reconstruir conservando método, cabeceras y cuerpo.
                return fetchOriginal(new Request(urlDestino, urlArg));
            };

            return Promise.any([
                pedir(urlPrimariaCompleta),
                pedir(urlAlternateCompleta)
            ]);
        }

        // Si no es una URL conocida, lanzar la fetch original normalmente
        return fetchOriginal.apply(window, args);
    };

    window.GameBoXDApi = {
        BASE_URL: BASE_URL_PRIMARIO,
        BASE_URL_ALTERNANTE: BASE_URL_ALTERNANTE
    };
})();

/**
 * Gestor centralizado de imágenes de GameBoXD.
 *
 * Las URLs de portada las introduce el usuario al crear un juego, así que pueden
 * apuntar a hosts que ya no existen (el antiguo bucket de S3 fue retirado).
 * El backend garantiza que el campo urlImagen está vacío o contiene una URL
 * http(s) válida; este gestor cubre el otro caso inevitable: que la URL sea
 * válida pero el host ya no responda, y degrade a una portada local.
 */
(function () {
    /** Portada local usada siempre que el juego no tenga imagen o esta falle al cargar. */
    const IMAGEN_PLACEHOLDER = 'recursos/img/placeholder-game.svg';

    /**
     * Indica si el registro trae una imagen propia.
     *
     * Antes esta función también descartaba el texto "placeholder" que el backend
     * guardaba en el campo URL. Ese literal ya no existe: el backend almacena null
     * cuando no hay imagen y rechaza cualquier valor que no sea una URL http(s).
     *
     * @param {*} url - Valor a comprobar.
     * @returns {boolean} true si hay una URL de imagen.
     */
    function tieneUrlImagen(url) {
        return typeof url === 'string' && url.trim() !== '';
    }

    /**
     * Host del CDN cuyas portadas sirve redimensionadas el backend.
     * Todas las portadas del catálogo viven aquí; el endpoint /api/imagenes
     * solo acepta este host (lista blanca contra SSRF).
     */
    const HOST_CDN_PORTADAS = 'cdn2.steamgriddb.com';

    /**
     * Construye la URL optimizada de una portada, si procede.
     *
     * <p>Los originales son PNG de ~730 KB. El backend los sirve a `ancho` px y
     * en JPEG (~30 KB), así que una tarjeta deja de costar medio megabyte.</p>
     *
     * @param {string} url - URL original de la portada.
     * @param {number} ancho - Ancho deseado en píxeles.
     * @param {number} [alto] - Alto deseado; si se indica, el backend recorta al
     *        centro para devolver exactamente ancho×alto (`object-fit: cover`).
     * @returns {string} URL optimizada, o la original si el host no aplica.
     */
    function optimizarUrlImagen(url, ancho, alto) {
        const original = String(url ?? '').trim();
        if (original === '') return original;

        let destino;
        try {
            destino = new URL(original);
        } catch (e) {
            return original;
        }

        if (destino.hostname !== HOST_CDN_PORTADAS) {
            return original;
        }

        const base = (window.GameBoXDApi && window.GameBoXDApi.BASE_URL) || '';
        const recorte = alto > 0 ? `&h=${alto}` : '';
        return `${base}/imagenes?url=${encodeURIComponent(original)}&w=${ancho}${recorte}`;
    }

    /**
     * Asigna la imagen a un elemento <img> con respaldo local.
     *
     * Cadena de respaldo: versión redimensionada en el backend → original
     * remota → portada local. Cada eslabón solo se usa si el anterior falla,
     * así que una caída del redimensionador nunca deja la tarjeta vacía.
     *
     * @param {HTMLImageElement} img - Elemento <img> destino.
     * @param {string} url - URL remota candidata; si no es válida se usa el placeholder.
     * @param {Function} [alFallar] - Callback opcional que sustituye al placeholder
     *        (por ejemplo, para ocultar el logo de una desarrolladora sin logo real).
     * @param {number} [ancho] - Ancho al que conviene pedir la portada (por defecto 300).
     * @param {number} [alto] - Alto de recorte; si se omite se conserva la proporción.
     */
    function aplicarImagen(img, url, alFallar, ancho, alto) {
        if (!img) return;

        const recurrir = function () {
            if (typeof alFallar === 'function') {
                alFallar(img);
            } else {
                img.src = IMAGEN_PLACEHOLDER;
            }
        };

        // Sin URL no hay ni una petición: se muestra la portada local directamente.
        if (!tieneUrlImagen(url)) {
            recurrir();
            return;
        }

        const original = url.trim();
        const optimizada = optimizarUrlImagen(original, ancho || 300, alto);

        // Si la optimizada falla, se intenta el original antes de rendirse.
        if (optimizada !== original) {
            img.addEventListener('error', function reintentarOriginal() {
                img.removeEventListener('error', reintentarOriginal);
                img.addEventListener('error', function manejarErrorImagen() {
                    img.removeEventListener('error', manejarErrorImagen);
                    recurrir();
                });
                img.src = original;
            });
            img.src = optimizada;
            return;
        }

        img.addEventListener('error', function manejarErrorImagen() {
            img.removeEventListener('error', manejarErrorImagen);
            recurrir();
        });

        img.src = original;
    }

    /**
     * Asigna la portada con varios tamaños candidatos (`srcset`).
     *
     * <p>El navegador elige según la densidad de píxeles de la pantalla, así
     * que un monitor normal descarga la variante pequeña y uno retina la
     * grande. Los candidatos se piden al redimensionador del backend, igual que
     * en {@link aplicarImagen}; si la variante elegida falla se reintenta el
     * original y, si también falla, el placeholder.</p>
     *
     * @param {HTMLImageElement} img - Elemento <img> destino.
     * @param {string} url - URL original de la portada.
     * @param {Function} [alFallar] - Callback opcional que sustituye al placeholder.
     * @param {number[]} anchos - Anchos candidatos, de menor a mayor.
     * @param {string} sizes - Ancho de presentación (atributo `sizes` del <img>).
     */
    function aplicarImagenResponsiva(img, url, alFallar, anchos, sizes) {
        if (!img) return;

        const recurrir = function () {
            if (typeof alFallar === 'function') {
                alFallar(img);
            } else {
                img.src = IMAGEN_PLACEHOLDER;
            }
        };

        if (!tieneUrlImagen(url)) {
            recurrir();
            return;
        }

        const original = url.trim();
        const optimizada = optimizarUrlImagen(original, 300);
        const candidatos = (anchos || [])
            .filter(function (ancho) { return Number.isFinite(ancho) && ancho > 0; })
            .map(function (ancho) {
                return optimizarUrlImagen(original, ancho) + ' ' + ancho + 'w';
            });

        // Host ajeno o URL inválida: no hay variantes que ofrecer (todas las
        // candidatas apuntarían al mismo archivo original).
        if (candidatos.length === 0 || optimizada === original) {
            aplicarImagen(img, original, alFallar);
            return;
        }

        img.addEventListener('error', function reintentarOriginal() {
            img.removeEventListener('error', reintentarOriginal);
            img.addEventListener('error', function manejarErrorImagen() {
                img.removeEventListener('error', manejarErrorImagen);
                recurrir();
            });
            // Sin srcset: si el elegido falla, el original es el único plan B.
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
            img.src = original;
        });

        if (sizes) img.setAttribute('sizes', sizes);
        img.setAttribute('srcset', candidatos.join(', '));
        // `src` queda como último recurso para navegadores sin srcset.
        img.src = optimizarUrlImagen(original, anchos[anchos.length - 1]);
    }

    window.GameBoXDImagenes = {
        IMAGEN_PLACEHOLDER: IMAGEN_PLACEHOLDER,
        tieneUrlImagen: tieneUrlImagen,
        optimizarUrlImagen: optimizarUrlImagen,
        aplicarImagen: aplicarImagen,
        aplicarImagenResponsiva: aplicarImagenResponsiva
    };
})();

/**
 * Lector de mensajes de error de la API.
 *
 * La API responde siempre con { "error": "mensaje", "status": n } (ver
 * ManejadorErrores). Antes de que existiera ese manejador, un error de negocio
 * llegaba como 500 con el cuerpo por defecto de Spring y los avisos al usuario
 * mostraban un volcado de JSON sin sentido.
 */
(function () {
    /**
     * Extrae un mensaje legible de una respuesta de error.
     *
     * @param {Response} response - Respuesta fallida de la API.
     * @param {string} porDefecto - Texto a usar si la API no devuelve mensaje.
     * @returns {Promise<string>} El mensaje de error legible.
     */
    async function mensajeError(response, porDefecto) {
        try {
            const cuerpo = await response.json();
            if (cuerpo && typeof cuerpo.error === 'string' && cuerpo.error.trim() !== '') {
                return cuerpo.error;
            }
        } catch (e) {
            // La respuesta no traía JSON (o ya se había consumido): usamos el texto plano.
        }
        try {
            const texto = await response.text();
            if (texto && texto.trim() !== '') {
                return texto.trim();
            }
        } catch (e) {
            // Sin cuerpo legible: nos quedamos con el mensaje por defecto.
        }
        return porDefecto;
    }

    window.GameBoXDErrores = {
        mensajeError: mensajeError
    };
})();
