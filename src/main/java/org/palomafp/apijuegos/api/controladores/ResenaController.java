package org.palomafp.apijuegos.api.controladores;

import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.dto.ResenaPublicaDTO;
import org.palomafp.apijuegos.api.services.ResenaService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

/**
 * Endpoints públicos de reseñas para URLs limpias y tarjetas sociales.
 */
@RestController
@RequestMapping("/api/resenas")
public class ResenaController {

    private final ResenaService resenaService;

    /**
     * Inyección por constructor.
     *
     * @param resenaService Servicio de reseñas públicas.
     */
    public ResenaController(ResenaService resenaService) {
        this.resenaService = resenaService;
    }

    /**
     * Devuelve una reseña pública por el id de su entrada de lista.
     *
     * @param miId Id interno de la entrada.
     * @return Reseña con juego, estudio y autor.
     */
    @GetMapping("/{miId}")
    public ResponseEntity<ResenaPublicaDTO> obtener(@PathVariable long miId) {
        ResenaPublicaDTO resena = resenaService.obtener(miId);
        if (resena == null) {
            throw new RecursoNoEncontradoException("No existe ninguna reseña pública con el id " + miId);
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic())
                .body(resena);
    }

    /**
     * Devuelve todas las reseñas con texto (para el prerender de OG).
     *
     * @return Lista de reseñas públicas.
     */
    @GetMapping
    public ResponseEntity<List<ResenaPublicaDTO>> listar() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(1)).cachePublic())
                .body(resenaService.obtenerTodas());
    }
}
