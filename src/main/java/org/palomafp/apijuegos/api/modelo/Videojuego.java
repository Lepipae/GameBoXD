package org.palomafp.apijuegos.api.modelo;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.TextIndexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

/**
 * Clase que representa a un videojuego
 * @author Andrés López
 */
@Document(collection = "Videojuegos")
public class Videojuego {
    @Id
    private String id;

    private Long miId;
    @NotBlank
    @Size(max = 100)
    @TextIndexed(weight = 3)
    private String nombre;
    @Size(max = 5000)
    private String descripcion;
    @Size(max = 500)
    private String urlImagen;
    private double notaMedia;
    private int idDesarrolladora;
    @TextIndexed(weight = 1)
    private List<String> tags;

    /** Fecha de salida en formato ISO AAAA-MM-DD; null si no se conoce. */
    private String fechaSalida;

    /** Contador de visualizaciones de la ficha; solo lo modifican los endpoints de la API. */
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private long visualizaciones;

    /** Fecha de creacion (auditoria de Spring Data MongoDB). */
    @CreatedDate
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Instant creadoEn;

    /** Fecha de la ultima modificacion (auditoria de Spring Data MongoDB). */
    @LastModifiedDate
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Instant actualizadoEn;

    /**
     * Constructor por defecto
     */
    public Videojuego(){}

    /**
     * Constructor con parametros
     * @param id                Id de MongoDB
     * @param miId              Id interno de la base de datos
     * @param nombre            Nombre del videojuego
     * @param descripcion       Descripcion o sinopsis
     * @param urlImagen         URL de la portada
     * @param notaMedia         Nota media del juego
     * @param tags              Lista de categorias o tags
     * @param idDesarrolladora  Id de la desarrolladora
     */
    public Videojuego(String id, Long miId, String nombre, String descripcion, String urlImagen, double notaMedia, List<String> tags, int idDesarrolladora) {
        this.id = id;
        setMiId(miId);
        setNombre(nombre);
        setDescripcion(descripcion);
        setUrlImagen(urlImagen);
        setNotaMedia(notaMedia);
        setTags(tags);
        setIdDesarrolladora(idDesarrolladora);
    }

    /**
     * Establece el id de la desarrolladora
     * @param idDesarrolladora Id de la desarrolladora a establecer
     */
    public void setIdDesarrolladora(int idDesarrolladora) {
        this.idDesarrolladora = idDesarrolladora;
    }

    /**
     * Obtiene el id de la desarrolladora
     * @return Id de la desarrolladora
     */
    public int getIdDesarrolladora() {
        return idDesarrolladora;
    }

    /**
     * Obtiene el id de MongoDB
     * @return Id de MongoDB
     */
    public String getId() {
        return id;
    }

    /**
     * Establece el id de MongoDB
     * @param id Id a establecer
     */
    public void setId(String id) {
        this.id = id;
    }

    /**
     * Obtiene el id interno
     * @return Id interno
     */
    public Long getMiId() {
        return miId;
    }

    /**
     * Establece el id interno
     * @param miId Id interno a establecer
     */
    public void setMiId(Long miId) {
        this.miId = miId;
    }

    /**
     * Obtiene el nombre del videojuego
     * @return Nombre
     */
    public String getNombre() {
        return nombre;
    }

    /**
     * Establece el nombre del videojuego
     * @param nombre Nombre a establecer
     */
    public void setNombre(String nombre) {
        if (nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("El nombre es requerido");
        }
        this.nombre = nombre;
    }

    /**
     * Obtiene la descripcion del videojuego
     * @return Descripcion
     */
    public String getDescripcion() {
        return descripcion;
    }

    /**
     * Establece la descripcion del videojuego
     * @param descripcion Descripcion a establecer
     */
    public void setDescripcion(String descripcion) {
        this.descripcion = descripcion;
    }

    /**
     * Obtiene la url de la portada
     *
     * @return URL de la portada, o null si el juego no tiene imagen
     */
    public String getUrlImagen() {
        return ValidadorUrlImagen.esAusente(urlImagen) ? null : urlImagen;
    }

    /**
     * Establece la url de la portada
     * @param urlImagen URL a establecer
     */
    public void setUrlImagen(String urlImagen) {
        this.urlImagen = ValidadorUrlImagen.normalizar(urlImagen);
    }

    /**
     * Obtiene la nota media
     * @return Nota media
     */
    public double getNotaMedia() {
        return notaMedia;
    }

    /**
     * Establece la nota media
     * @param notaMedia Nota a establecer
     */
    public void setNotaMedia(double notaMedia) {
        this.notaMedia = notaMedia;
    }

    /**
     * Obtiene la lista de tags
     * @return Tags o categorias
     */
    public List<String> getTags() {
        return tags;
    }

    /**
     * Establece la lista de tags
     * @param tags Tags a establecer
     */
    public void setTags(List<String> tags) {
        this.tags = tags;
    }

    /**
     * Obtiene la fecha de salida del videojuego.
     *
     * @return Fecha ISO AAAA-MM-DD, o null si no se conoce.
     */
    public String getFechaSalida() {
        return fechaSalida;
    }

    /**
     * Establece la fecha de salida del videojuego.
     *
     * <p>Se guarda siempre como texto ISO AAAA-MM-DD para que el orden
     * lexicográfico coincida con el cronológico y para evitar problemas de
     * zona horaria. Un valor vacío se guarda como {@code null}.</p>
     *
     * @param fechaSalida Fecha en formato AAAA-MM-DD, o null/vacío.
     * @throws IllegalArgumentException Si el formato no es una fecha ISO válida.
     */
    public void setFechaSalida(String fechaSalida) {
        if (fechaSalida == null || fechaSalida.isBlank()) {
            this.fechaSalida = null;
            return;
        }
        try {
            this.fechaSalida = LocalDate.parse(fechaSalida.trim()).toString();
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("La fecha de salida debe tener el formato AAAA-MM-DD");
        }
    }

    /**
     * Obtiene las visualizaciones acumuladas de la ficha.
     *
     * @return Número de visualizaciones (nunca negativo).
     */
    public long getVisualizaciones() {
        return visualizaciones;
    }

    /**
     * Establece las visualizaciones acumuladas.
     *
     * @param visualizaciones Número de visualizaciones.
     */
    public void setVisualizaciones(long visualizaciones) {
        this.visualizaciones = Math.max(0, visualizaciones);
    }

    /**
     * Obtiene la fecha de creacion del videojuego
     * @return Fecha de creacion
     */
    public Instant getCreadoEn() {
        return creadoEn;
    }

    /**
     * Establece la fecha de creacion del videojuego
     * @param creadoEn Fecha de creacion
     */
    public void setCreadoEn(Instant creadoEn) {
        this.creadoEn = creadoEn;
    }

    /**
     * Obtiene la fecha de la ultima modificacion
     * @return Fecha de modificacion
     */
    public Instant getActualizadoEn() {
        return actualizadoEn;
    }

    /**
     * Establece la fecha de la ultima modificacion
     * @param actualizadoEn Fecha de modificacion
     */
    public void setActualizadoEn(Instant actualizadoEn) {
        this.actualizadoEn = actualizadoEn;
    }
}
