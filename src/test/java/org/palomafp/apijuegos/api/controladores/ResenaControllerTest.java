package org.palomafp.apijuegos.api.controladores;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.dto.ResenaPublicaDTO;
import org.palomafp.apijuegos.api.modelo.dto.ResumenVideojuego;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.palomafp.apijuegos.api.services.ResenaService;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ResenaControllerTest {

    @Mock
    private ResenaService resenaService;

    @InjectMocks
    private ResenaController resenaController;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    private static ResenaPublicaDTO resena(long id) {
        EntradaLista entrada = new EntradaLista();
        entrada.setMiId(id);
        entrada.setResenya("Buen juego");
        return new ResenaPublicaDTO(
                entrada,
                new ResumenVideojuego(null, 10L, "Hollow Knight", null, 9.0, 1, List.of()),
                null,
                new UsuarioPublicoDTO(1, "ana", null));
    }

    @Test
    void obtenerDevuelveLaResenaConCachePublica() {
        when(resenaService.obtener(5)).thenReturn(resena(5));

        var respuesta = resenaController.obtener(5);

        assertEquals(200, respuesta.getStatusCode().value());
        assertNotNull(respuesta.getBody());
        assertEquals("Hollow Knight", respuesta.getBody().juego().nombre());
        assertTrue(respuesta.getHeaders().getCacheControl().contains("max-age=30"));
        assertTrue(respuesta.getHeaders().getCacheControl().contains("public"));
    }

    @Test
    void obtenerInexistenteLanzaNoEncontrado() {
        when(resenaService.obtener(99)).thenReturn(null);
        assertThrows(RecursoNoEncontradoException.class, () -> resenaController.obtener(99));
    }

    @Test
    void listarDevuelveTodasLasResenas() {
        when(resenaService.obtenerTodas()).thenReturn(List.of(resena(1), resena(2)));

        var respuesta = resenaController.listar();

        assertEquals(200, respuesta.getStatusCode().value());
        assertEquals(2, respuesta.getBody().size());
        assertTrue(respuesta.getHeaders().getCacheControl().contains("max-age=60"));
    }
}
