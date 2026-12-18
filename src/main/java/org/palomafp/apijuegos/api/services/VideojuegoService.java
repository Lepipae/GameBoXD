package org.palomafp.apijuegos.api.services;

import org.palomafp.apijuegos.api.excepciones.RecursoDuplicadoException;
import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.Videojuego;
import org.palomafp.apijuegos.api.modelo.ValidadorUrlImagen;
import org.palomafp.apijuegos.api.modelo.dto.PaginaVideojuegos;
import org.palomafp.apijuegos.api.modelo.dto.ResumenVideojuego;
import org.palomafp.apijuegos.api.modelo.enums.OrdenVideojuego;
import org.palomafp.apijuegos.api.repositories.VideojuegoRepo;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Collation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.TextCriteria;
import org.springframework.data.mongodb.core.query.TextQuery;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * Servicio que gestiona la logica de negocio de Videojuego
 * @author Andrés López
 */
@Service
public class VideojuegoService {

    /** Tamaño máximo de página aceptado: evita que un cliente pida el catálogo entero "de una". */
    public static final int MAX_TAMANO_PAGINA = 60;

    /** Tope de ids que se pueden pedir en una sola llamada al endpoint de lote. */
    public static final int MAX_IDS_LOTE = 200;

    /** Orden estable por id público: sin él, MongoDB puede devolver las páginas desordenadas. */
    private static final Sort ORDEN_POR_ID = Sort.by(Sort.Direction.ASC, "miId");

    /** Relevancia sin texto: primero los más vistos, luego mejor nota y, para empatar, id. */
    private static final Sort ORDEN_RELEVANCIA = Sort.by(
            Sort.Order.desc("visualizaciones"),
            Sort.Order.desc("notaMedia"),
            Sort.Order.asc("miId"));

    /** Alfabético A-Z con el id como desempate estable entre páginas. */
    private static final Sort ORDEN_ALFABETICO = Sort.by(
            Sort.Order.asc("nombre"),
            Sort.Order.asc("miId"));

    /** Fecha de salida más reciente primero; los documentos sin fecha quedan al final. */
    private static final Sort ORDEN_FECHA_SALIDA = Sort.by(
            Sort.Order.desc("fechaSalida"),
            Sort.Order.asc("miId"));

    /**
     * Collation en español con fuerza secundaria: ignora mayúsculas y ordena
     * letras con tilde como en un diccionario (antes "Zelda" iba antes que "apple").
     */
    private static final Collation COLLATION_ALFABETICA =
            Collation.of("es").strength(Collation.ComparisonLevel.secondary());

    /** Campos que necesita una tarjeta; el resto del documento no viaja al cliente. */
    private static final String[] CAMPOS_RESUMEN = {
            "miId", "nombre", "urlImagen", "notaMedia", "idDesarrolladora", "tags"
    };

    /** Colección real en Atlas (el nombre del documento va en mayúscula). */
    private static final String COLECCION = "Videojuegos";

    /** Tamaño de página por defecto cuando el cliente no pide uno. */
    private static final int TAMANO_PAGINA_POR_DEFECTO = 24;

    /** Clave de caché del catálogo completo (endpoint de compatibilidad). */
    private static final String CLAVE_CATALOGO = "videojuegos:catalogo";

    /** Clave de caché del juego del hero. */
    private static final String CLAVE_HERO = "videojuegos:hero";

    /** Prefijo de las recomendaciones: hay una entrada por tamaño pedido. */
    private static final String CLAVE_RECOMENDACIONES = "videojuegos:recomendaciones:";

    /** El catálogo completo solo cambia al escribir: 2 minutos de caché. */
    private static final Duration TTL_CATALOGO = Duration.ofMinutes(2);

    /** El hero cambia al puntuar un juego: 1 minuto, igual que su Cache-Control. */
    private static final Duration TTL_HERO = Duration.ofMinutes(1);

    /** Las recomendaciones son aleatorias: 30 s, igual que su Cache-Control. */
    private static final Duration TTL_RECOMENDACIONES = Duration.ofSeconds(30);

    private final VideojuegoRepo videojuegoRepo;
    private final EntradaListaService entradaListaService;
    private final MongoTemplate mongoTemplate;
    private final CacheTemporal cacheTemporal;

    /**
     * Inyección por constructor: las dependencias quedan {@code final}.
     *
     * @param videojuegoRepo    Repositorio de videojuegos.
     * @param entradaListaService Servicio de entradas de lista, para la cascada de borrado.
     * @param mongoTemplate     Plantilla de MongoDB para las consultas paginadas y proyecciones.
     */
    public VideojuegoService(VideojuegoRepo videojuegoRepo, EntradaListaService entradaListaService,
                             MongoTemplate mongoTemplate, CacheTemporal cacheTemporal) {
        this.videojuegoRepo = videojuegoRepo;
        this.entradaListaService = entradaListaService;
        this.mongoTemplate = mongoTemplate;
        this.cacheTemporal = cacheTemporal;
    }

    /**
     * Metodo que devuelve todos los videojuegos de la base de datos
     * @return  Lista de todos los juegos
     */
    public List<Videojuego> obtenerTodos() {
        // Se mantiene por compatibilidad con clientes antiguos. Es la lectura
        // más pesada (198 documentos, ~100 KB) y cambia solo al escribir, así
        // que se cachea en memoria además de en el navegador.
        return cacheTemporal.obtener(CLAVE_CATALOGO, TTL_CATALOGO, videojuegoRepo::findAll);
    }

    /**
     * Metodo que obtiene un videojuego asociado a su id interno
     * @param idVideojuego  id interno
     * @return  Videojuego asociado al id
     */
    public Videojuego obtenerPorId(long idVideojuego) {
        return videojuegoRepo.findByMiId(idVideojuego);
    }

    /**
     * Obtiene un videojuego a partir de su nombre
     * @param nombreVideojuego Nombre del videojuego
     * @return Videojuego encontrado o null
     */
    public Videojuego obtenerPorNombre(String nombreVideojuego) {
        return videojuegoRepo.findByNombre(nombreVideojuego);
    }

    /**
     * Obtiene una lista de videojuegos a partir de un tag o categoria
     * @param tag Categoria a buscar
     * @return Lista de videojuegos con el tag
     */
    public List<Videojuego> obtenerPorTags(String tag) {
        return videojuegoRepo.findByTags(tag);
    }

    /**
     * Obtiene una lista de videojuegos creados por una desarrolladora
     * @param desarrolladora Id interno de la desarrolladora
     * @return Lista de videojuegos de la desarrolladora
     */
    public List<Videojuego> obtenerPorDesarrolladora(int desarrolladora) {
        return videojuegoRepo.findByIdDesarrolladora(desarrolladora);
    }

    /**
     * Metodo que obtiene el videojuego con más entradas de lista, de cara al
     * hero del index (lo más reseñado en el momento).
     *
     * @return Juego más reseñado, o null si todavía no hay entradas.
     */
    public Videojuego obtenerMasResenyado() {
        // Agregación sobre toda la colección de entradas (~250 ms medidos).
        // Alimenta el hero, que es el LCP del index: cachearlo hace que la
        // portada no espere a Atlas en cada visita.
        return cacheTemporal.obtener(CLAVE_HERO, TTL_HERO, entradaListaService::juegoConMasEntradas);
    }

    /**
     * Busca videojuegos con filtros opcionales y devuelve solo la página pedida.
     *
     * <p>Sustituye al patrón anterior, en el que el frontend descargaba el
     * catálogo completo (101 KB) para filtrarlo en el navegador. Aquí el filtro
     * y el corte de página los hace MongoDB, y el cliente recibe únicamente los
     * campos que pinta una tarjeta.</p>
     *
     * <p>Se excluyen los juegos sin nombre o sin portada utilizable: la rejilla
     * de búsqueda nunca los mostraba, así que devolverlos solo gastaría ancho de
     * banda y descuadraría los totales.</p>
     *
     * @param texto             Texto libre a buscar en el nombre o en las etiquetas ({@code null} o vacío = sin filtro).
     * @param tag               Etiqueta exacta (sin distinguir mayúsculas), o {@code null}.
     * @param idDesarrolladora  Id de la desarrolladora, o {@code null}.
     * @param page              Número de página, empezando en 0.
     * @param size              Tamaño de página (se acota a {@link #MAX_TAMANO_PAGINA}).
     * @return Página de resúmenes con los totales para paginar.
     */
    public PaginaVideojuegos buscar(String texto, String tag, Integer idDesarrolladora, int page, int size) {
        return buscar(texto, tag, idDesarrolladora, page, size, null);
    }

    /**
     * Busca videojuegos con filtros opcionales, un orden concreto y paginación.
     *
     * @param texto             Texto libre a buscar en el nombre o en las etiquetas ({@code null} o vacío = sin filtro).
     * @param tag               Etiqueta exacta (sin distinguir mayúsculas), o {@code null}.
     * @param idDesarrolladora  Id de la desarrolladora, o {@code null}.
     * @param page              Número de página, empezando en 0.
     * @param size              Tamaño de página (se acota a {@link #MAX_TAMANO_PAGINA}).
     * @param ordenTexto        Orden: relevancia, alfabetico o fecha-salida (null = relevancia).
     * @return Página de resúmenes con los totales para paginar.
     */
    public PaginaVideojuegos buscar(String texto, String tag, Integer idDesarrolladora, int page,
                                    int size, String ordenTexto) {
        OrdenVideojuego orden = OrdenVideojuego.desde(ordenTexto);
        int pagina = Math.max(0, page);
        int tamano = size <= 0 ? TAMANO_PAGINA_POR_DEFECTO : Math.min(size, MAX_TAMANO_PAGINA);

        List<Criteria> filtros = new ArrayList<>();

        if (tag != null && !tag.isBlank()) {
            // Igualdad de etiqueta (sin distinguir mayúsculas). Sigue siendo un
            // filtro por tag, no la búsqueda libre por título.
            filtros.add(Criteria.where("tags").regex("^" + Pattern.quote(tag.trim()) + "$", "i"));
        }
        if (idDesarrolladora != null) {
            filtros.add(Criteria.where("idDesarrolladora").is(idDesarrolladora));
        }

        // Solo juegos pintables: nombre no vacío y portada que no sea el
        // marcador heredado "placeholder".
        filtros.add(Criteria.where("nombre").nin(null, ""));
        filtros.add(Criteria.where("urlImagen").nin(null, "", ValidadorUrlImagen.VALOR_HEREDADO));

        Criteria criterios = new Criteria().andOperator(filtros.toArray(new Criteria[0]));

        boolean hayTexto = texto != null && !texto.isBlank();
        long total;
        List<Videojuego> encontrados;

        if (hayTexto) {
            // Busqueda con el indice de texto del catalogo (nombre con peso 3,
            // tags con peso 1): MongoDB resuelve el matching y puntua resultados.
            // Antes se usaba $regex sobre nombre, que recorre la coleccion entera
            // y no puntua resultados.
            TextCriteria textoCriteria = TextCriteria.forDefaultLanguage()
                    .matching(texto.trim())
                    .caseSensitive(false)
                    .diacriticSensitive(false);

            TextQuery conteo = TextQuery.queryText(textoCriteria);
            conteo.addCriteria(criterios);
            total = mongoTemplate.count(conteo, Videojuego.class, COLECCION);

            TextQuery consultaTexto = TextQuery.queryText(textoCriteria);
            consultaTexto.addCriteria(criterios);
            Query consulta;
            if (orden == OrdenVideojuego.RELEVANCIA) {
                consultaTexto.sortByScore();
                consulta = consultaTexto;
            } else {
                consulta = consultaTexto.with(ordenMongo(orden));
            }
            if (orden == OrdenVideojuego.ALFABETICO) {
                consulta.collation(COLLATION_ALFABETICA);
            }
            consulta.skip((long) pagina * tamano).limit(tamano);
            consulta.fields().include(CAMPOS_RESUMEN);

            encontrados = mongoTemplate.find(consulta, Videojuego.class, COLECCION);
        } else {
            total = mongoTemplate.count(new Query(criterios), Videojuego.class, COLECCION);

            Query consulta = new Query(criterios).with(ordenMongo(orden))
                    .skip((long) pagina * tamano)
                    .limit(tamano);
            if (orden == OrdenVideojuego.ALFABETICO) {
                consulta.collation(COLLATION_ALFABETICA);
            }
            consulta.fields().include(CAMPOS_RESUMEN);

            encontrados = mongoTemplate.find(consulta, Videojuego.class, COLECCION);
        }

        List<ResumenVideojuego> contenido = encontrados.stream()
                .map(ResumenVideojuego::de)
                .toList();

        return PaginaVideojuegos.de(contenido, pagina, tamano, total);
    }

    /**
     * Traduce el orden pedido al sort de MongoDB.
     *
     * @param orden Orden validado.
     * @return Sort listo para la consulta.
     */
    private static Sort ordenMongo(OrdenVideojuego orden) {
        return switch (orden) {
            case ALFABETICO -> ORDEN_ALFABETICO;
            case FECHA_SALIDA -> ORDEN_FECHA_SALIDA;
            case RELEVANCIA -> ORDEN_RELEVANCIA;
        };
    }

    /**
     * Incrementa de forma atómica el contador de visualizaciones de un juego.
     *
     * <p>Usa {@code $inc} para no perder incrementos concurrentes y devuelve el
     * total ya actualizado en la misma operación con {@code findAndModify}.</p>
     *
     * @param miId Id interno del videojuego.
     * @return Visualizaciones totales tras el incremento.
     * @throws RecursoNoEncontradoException Si el videojuego no existe.
     */
    public long registrarVisualizacion(long miId) {
        Query consulta = Query.query(Criteria.where("miId").is(miId));
        Update incremento = new Update().inc("visualizaciones", 1);
        Videojuego actualizado = mongoTemplate.findAndModify(
                consulta,
                incremento,
                FindAndModifyOptions.options().returnNew(true),
                Videojuego.class,
                COLECCION);
        if (actualizado == null) {
            throw new RecursoNoEncontradoException("No existe ningun videojuego con el id " + miId);
        }
        return actualizado.getVisualizaciones();
    }

    /**
     * Devuelve una muestra aleatoria de juegos para el index.
     *
     * <p>Antes el index descargaba los 198 juegos para pintar 4 tarjetas. Con
     * {@code $sample} MongoDB elige los documentos servidor-side y solo viajan
     * los cuatro resúmenes: la portada deja de costar ~100 KB y pasa a costar
     * ~2 KB.</p>
     *
     * @param limite Número de juegos deseados (se acota a {@link #MAX_TAMANO_PAGINA}).
     * @return Lista de resúmenes aleatorios; vacía si no hay juegos válidos.
     */
    public List<ResumenVideojuego> recomendaciones(int limite) {
        int cantidad = Math.max(1, Math.min(limite, MAX_TAMANO_PAGINA));

        // $sample es aleatorio: dentro de los 30 s de vida de la caché el index
        // repite la misma selección, igual que ya hacía la caché HTTP.
        return cacheTemporal.obtener(
                CLAVE_RECOMENDACIONES + cantidad,
                TTL_RECOMENDACIONES,
                () -> muestrearJuegos(cantidad));
    }

    /**
     * Ejecuta la agregación {@code $sample} que elige los juegos recomendados.
     *
     * @param cantidad Número de juegos a muestrear.
     * @return Resúmenes aleatorios.
     */
    private List<ResumenVideojuego> muestrearJuegos(int cantidad) {
        Criteria criterios = new Criteria().andOperator(
                Criteria.where("nombre").nin(null, ""),
                Criteria.where("urlImagen").nin(null, "", ValidadorUrlImagen.VALOR_HEREDADO)
        );

        Aggregation agregacion = Aggregation.newAggregation(
                Aggregation.match(criterios),
                Aggregation.sample(cantidad),
                Aggregation.project(CAMPOS_RESUMEN)
        );

        return mongoTemplate
                .aggregate(agregacion, COLECCION, Document.class)
                .getMappedResults()
                .stream()
                .map(VideojuegoService::aResumen)
                .toList();
    }

    /**
     * Devuelve los resúmenes de varios juegos en una sola consulta.
     *
     * <p>Pensado para "Mi lista": antes el frontend pedía cada juego uno a uno
     * (N peticiones) y ahora resuelve todos los ids de una vez.</p>
     *
     * @param ids Ids públicos de los juegos (se deduplican y se acotan a {@link #MAX_IDS_LOTE}).
     * @return Resúmenes encontrados; los ids inexistentes simplemente no aparecen.
     */
    public List<ResumenVideojuego> resumenPorIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }

        List<Long> unicos = ids.stream()
                .filter(Objects::nonNull)
                .distinct()
                .limit(MAX_IDS_LOTE)
                .toList();

        if (unicos.isEmpty()) {
            return List.of();
        }

        Query consulta = new Query(Criteria.where("miId").in(unicos));
        consulta.fields().include(CAMPOS_RESUMEN);

        return mongoTemplate.find(consulta, Videojuego.class, COLECCION)
                .stream()
                .map(ResumenVideojuego::de)
                .toList();
    }

    /**
     * Convierte un documento de agregación en el resumen que consume el frontend.
     *
     * @param doc Documento devuelto por MongoDB.
     * @return Resumen ligero del juego.
     */
    private static ResumenVideojuego aResumen(Document doc) {
        Object id = doc.get("_id");
        Object miId = doc.get("miId");
        Object nota = doc.get("notaMedia");
        Object desarrolladora = doc.get("idDesarrolladora");

        List<String> tags = List.of();
        if (doc.get("tags") instanceof List<?> lista) {
            tags = lista.stream().map(String::valueOf).toList();
        }

        return new ResumenVideojuego(
                id == null ? null : id.toString(),
                miId instanceof Number numero ? numero.longValue() : null,
                doc.getString("nombre"),
                doc.getString("urlImagen"),
                nota instanceof Number numero ? numero.doubleValue() : 0d,
                desarrolladora instanceof Number numero ? numero.intValue() : 0,
                tags
        );
    }

    /**
     * Guarda un videojuego en la base de datos
     * @param videojuego Objeto a guardar
     * @return Videojuego guardado
     * @throws RecursoDuplicadoException si el videojuego ya existe
     */
    public Videojuego guardar(Videojuego videojuego) {
        if (videojuego.getId() == null) {
            Videojuego ultimo = videojuegoRepo.encontrarUltimoId();
            videojuego.setMiId(ultimo != null ? ultimo.getMiId() + 1 : 1);
            // Un juego nuevo empieza sin visualizaciones; el campo es READ_ONLY
            // en la serializacion, pero se fuerza tambien aqui por si el objeto
            // llega desde otro servicio interno.
            videojuego.setVisualizaciones(0);
        }

        // Igual que en UsuarioService: al actualizar, el registro con el mismo
        // nombre solo es duplicado si es OTRO juego distinto del que se guarda.
        Videojuego previo = videojuegoRepo.findByNombre(videojuego.getNombre());
        boolean esOtro = previo != null
                && (videojuego.getId() == null || !previo.getId().equals(videojuego.getId()));
        if (esOtro) {
            throw new RecursoDuplicadoException("Ya existe un videojuego con ese nombre");
        }

        Videojuego guardado = videojuegoRepo.save(videojuego);
        // El catálogo y las recomendaciones acaban de cambiar.
        cacheTemporal.invalidar("videojuegos:");
        return guardado;
    }

    /**
     * Borra un videojuego a partir de su id interno y elimina sus entradas asociadas
     * @param id Id interno del videojuego
     */
    public void borrarVideojuego(long id) {
        entradaListaService.borrarPorVideojuego(id);
        videojuegoRepo.deleteByMiId(id);
        cacheTemporal.invalidar("videojuegos:");
    }
}
