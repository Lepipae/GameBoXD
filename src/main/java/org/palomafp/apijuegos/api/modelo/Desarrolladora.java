package org.palomafp.apijuegos.api.modelo;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/**
 * Clase que representa a una desarrolladora de videojuegos
 * 
 * @author Andrés López
 */
@Document(collection = "Desarrolladoras")
public class Desarrolladora {
    @Id
    private String id;

    private Integer miId;
    @Size(max = 500)
    private String urlImagen;
    @NotBlank
    @Size(max = 100)
    private String nombre;
    @Size(max = 100)
    private String pais;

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
    public Desarrolladora() {
    }

    /**
     * Constructor con parametros
     * 
     * @param id        Id de MongoDB
     * @param pais      Pais de origen de la desarrolladora
     * @param nombre    Nombre de la desarrolladora
     * @param urlImagen URL de la imagen o logo
     * @param miId      Id interno de la base de datos
     */
    public Desarrolladora(String id, String pais, String nombre, String urlImagen, Integer miId) {
        this.id = id;
        setPais(pais);
        setNombre(nombre);
        setUrlImagen(urlImagen);
        setMiId(miId);
    }

    /**
     * Establece el id de MongoDB
     * 
     * @param id Id a establecer
     */
    public void setId(String id) {
        this.id = id;
    }

    /**
     * Obtiene el id de MongoDB
     * 
     * @return Id de MongoDB
     */
    public String getId() {
        return id;
    }

    /**
     * Obtiene el id interno
     * 
     * @return Id interno
     */
    public Integer getMiId() {
        return miId;
    }

    /**
     * Establece el id interno
     * 
     * @param miId Id interno a establecer
     */
    public void setMiId(Integer miId) {
        this.miId = miId;
    }

    /**
     * Obtiene la url de la imagen
     *
     * <p>Los registros antiguos guardaban el texto {@code "placeholder"} en este
     * campo. Se devuelve como {@code null} para que ese valor heredado no llegue
     * a la API ni al frontend. La fila antigua se corrige sola la proxima vez que
     * se guarde la desarrolladora.</p>
     *
     * @return URL de la imagen, o null si no tiene logo
     */
    public String getUrlImagen() {
        return ValidadorUrlImagen.esAusente(urlImagen) ? null : urlImagen;
    }

    /**
     * Establece la url de la imagen
     * 
     * @param urlImagen URL a establecer
     */
    public void setUrlImagen(String urlImagen) {
        this.urlImagen = ValidadorUrlImagen.normalizar(urlImagen);
    }

    /**
     * Obtiene el nombre de la desarrolladora
     * 
     * @return Nombre
     */
    public String getNombre() {
        return nombre;
    }

    /**
     * Establece el nombre de la desarrolladora
     * 
     * @param nombre Nombre a establecer
     */
    public void setNombre(String nombre) {
        if (nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("Nombre no valido");
        }
        this.nombre = nombre;
    }

    /**
     * Obtiene el pais de la desarrolladora
     * 
     * @return Pais
     */
    public String getPais() {
        return pais;
    }

    /**
     * Establece el pais de la desarrolladora
     * 
     * @param pais Pais a establecer
     */
    public void setPais(String pais) {
        if (pais == null || pais.isBlank()) {
            throw new IllegalArgumentException("El pais es necesario");
        }
        this.pais = pais;
    }

    /**
     * Obtiene la fecha de creacion de la desarrolladora
     * @return Fecha de creacion
     */
    public Instant getCreadoEn() {
        return creadoEn;
    }

    /**
     * Establece la fecha de creacion de la desarrolladora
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
