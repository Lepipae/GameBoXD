package org.palomafp.apijuegos.api.controladores;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.palomafp.apijuegos.api.modelo.dto.ListaCompartibleDTO;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.palomafp.apijuegos.api.services.CompartirService;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CompartirControllerTest {

    @Mock
    private CompartirService compartirService;

    @InjectMocks
    private CompartirController compartirController;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void listasDevuelveElIndiceConCachePublica() {
        when(compartirService.obtenerListas()).thenReturn(List.of(
                new ListaCompartibleDTO(new UsuarioPublicoDTO(1, "ana", null), 2, 15, null)
        ));

        var respuesta = compartirController.listas();

        assertEquals(200, respuesta.getStatusCode().value());
        assertNotNull(respuesta.getBody());
        assertEquals(1, respuesta.getBody().size());
        assertEquals("ana", respuesta.getBody().get(0).usuario().nombre());
        assertTrue(respuesta.getHeaders().getCacheControl().contains("max-age=120"));
    }
}
