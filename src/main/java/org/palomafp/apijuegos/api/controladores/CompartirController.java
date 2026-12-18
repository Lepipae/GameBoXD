package org.palomafp.apijuegos.api.controladores;

import org.palomafp.apijuegos.api.modelo.dto.ListaCompartibleDTO;
import org.palomafp.apijuegos.api.services.CompartirService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

/**
 * Metadatos públicos para compartir listas y prerenderizar sus tarjetas OG.
 */
@RestController
@RequestMapping("/api/compartir")
public class CompartirController {

    private final CompartirService compartirService;

    /**
     * Inyección por constructor.
     *
     * @param compartirService Servicio de listas compartibles.
     */
    public CompartirController(CompartirService compartirService) {
        this.compartirService = compartirService;
    }

    /**
     * Devuelve el índice de listas públicas con sus datos para Open Graph.
     *
     * @return Listas compartibles ordenadas por nombre.
     */
    @GetMapping("/listas")
    public ResponseEntity<List<ListaCompartibleDTO>> listas() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(2)).cachePublic())
                .body(compartirService.obtenerListas());
    }
}
