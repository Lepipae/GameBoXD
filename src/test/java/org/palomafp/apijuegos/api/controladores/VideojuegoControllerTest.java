package org.palomafp.apijuegos.api.controladores;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.Videojuego;
import org.palomafp.apijuegos.api.modelo.dto.PaginaVideojuegos;
import org.palomafp.apijuegos.api.services.VideojuegoService;
import org.springframework.http.ResponseEntity;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class VideojuegoControllerTest {

    @Mock
    private VideojuegoService videojuegoService;

    @InjectMocks
    private VideojuegoController videojuegoController;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void obtenerTodos() {
        Videojuego v = new Videojuego();
        when(videojuegoService.obtenerTodos()).thenReturn(Arrays.asList(v));

        List<Videojuego> result = videojuegoController.obtenerTodos().getBody();
        assertEquals(1, result.size());
        verify(videojuegoService, times(1)).obtenerTodos();
    }

    @Test
    void obtenerPorId() {
        Videojuego v = new Videojuego();
        when(videojuegoService.obtenerPorId(1L)).thenReturn(v);

        Videojuego result = videojuegoController.obtenerPorId(1L).getBody();
        assertNotNull(result);
        verify(videojuegoService, times(1)).obtenerPorId(1L);
    }

    @Test
    void obtenerPorNombre() {
        Videojuego v = new Videojuego();
        when(videojuegoService.obtenerPorNombre("Test")).thenReturn(v);

        Videojuego result = videojuegoController.obtenerPorNombre("Test");
        assertNotNull(result);
        verify(videojuegoService, times(1)).obtenerPorNombre("Test");
    }

    @Test
    void obtenerPorTags() {
        Videojuego v = new Videojuego();
        when(videojuegoService.obtenerPorTags("Tag")).thenReturn(Arrays.asList(v));

        List<Videojuego> result = videojuegoController.obtenerPorTags("Tag");
        assertEquals(1, result.size());
        verify(videojuegoService, times(1)).obtenerPorTags("Tag");
    }

    @Test
    void obtenerPorDesarrolladora() {
        Videojuego v = new Videojuego();
        when(videojuegoService.obtenerPorDesarrolladora(1)).thenReturn(Arrays.asList(v));

        List<Videojuego> result = videojuegoController.obtenerPorDesarrolladora(1);
        assertEquals(1, result.size());
        verify(videojuegoService, times(1)).obtenerPorDesarrolladora(1);
    }

    @Test
    void buscarPasaElOrdenAlServicio() {
        PaginaVideojuegos pagina = PaginaVideojuegos.de(List.of(), 0, 24, 0);
        when(videojuegoService.buscar(null, null, null, 0, 24, "fecha-salida"))
                .thenReturn(pagina);

        ResponseEntity<PaginaVideojuegos> respuesta =
                videojuegoController.buscar(null, null, null, 0, 24, "fecha-salida");

        assertEquals(200, respuesta.getStatusCode().value());
        assertEquals("0", respuesta.getHeaders().getFirst("X-Total-Count"));
        verify(videojuegoService, times(1)).buscar(null, null, null, 0, 24, "fecha-salida");
    }

    @Test
    void registrarVisualizacionDevuelveElTotalActualizado() {
        when(videojuegoService.registrarVisualizacion(5L)).thenReturn(9L);

        var respuesta = videojuegoController.registrarVisualizacion(5L);

        assertNotNull(respuesta.getBody());
        assertEquals(9L, respuesta.getBody().visualizaciones());
        verify(videojuegoService, times(1)).registrarVisualizacion(5L);
    }

    @Test
    void guardar() {
        Videojuego v = new Videojuego();
        when(videojuegoService.guardar(v)).thenReturn(v);

        Videojuego result = videojuegoController.guardar(v);
        assertNotNull(result);
        verify(videojuegoService, times(1)).guardar(v);
    }

    /**
     * La edición de ficha conserva id de Mongo y miId, y actualiza solo los
     * campos editables (con tags limpios, sin vacíos ni duplicados).
     */
    @Test
    void actualizarModificaSoloLosCamposEditables() {
        Videojuego existente = new Videojuego();
        existente.setId("mongo-id");
        existente.setMiId(5L);
        existente.setNombre("Viejo");
        existente.setVisualizaciones(17L);

        Videojuego cambios = new Videojuego();
        cambios.setNombre("Nuevo");
        cambios.setDescripcion("Nueva descripcion");
        cambios.setUrlImagen("https://x.com/a.png");
        cambios.setNotaMedia(8.5);
        cambios.setIdDesarrolladora(3);
        cambios.setFechaSalida("2024-03-15");
        cambios.setVisualizaciones(999L);
        cambios.setTags(Arrays.asList(" RPG ", "", "RPG", "Accion"));

        when(videojuegoService.obtenerPorId(5L)).thenReturn(existente);
        when(videojuegoService.guardar(existente)).thenReturn(existente);

        Videojuego result = videojuegoController.actualizar(5L, cambios);

        assertNotNull(result);
        assertEquals("mongo-id", result.getId());
        assertEquals(5L, result.getMiId());
        assertEquals("Nuevo", result.getNombre());
        assertEquals("Nueva descripcion", result.getDescripcion());
        assertEquals(8.5, result.getNotaMedia());
        assertEquals(3, result.getIdDesarrolladora());
        assertEquals("2024-03-15", result.getFechaSalida());
        assertEquals(17L, result.getVisualizaciones());
        assertEquals(List.of("RPG", "Accion"), result.getTags());
        verify(videojuegoService, times(1)).guardar(existente);
    }

    @Test
    void actualizarConNotaFueraDeRangoLanzaError() {
        Videojuego cambios = new Videojuego();
        cambios.setNombre("Nuevo");
        cambios.setNotaMedia(11);

        assertThrows(IllegalArgumentException.class,
                () -> videojuegoController.actualizar(5L, cambios));
        verify(videojuegoService, never()).guardar(any());
    }

    @Test
    void actualizarInexistenteLanzaNoEncontrado() {
        Videojuego cambios = new Videojuego();
        cambios.setNombre("Nuevo");
        cambios.setNotaMedia(8);
        when(videojuegoService.obtenerPorId(99L)).thenReturn(null);

        assertThrows(RecursoNoEncontradoException.class,
                () -> videojuegoController.actualizar(99L, cambios));
    }

    @Test
    void borrarVideojuego() {
        doNothing().when(videojuegoService).borrarVideojuego(1L);
        videojuegoController.borrarVideojuego(1L);
        verify(videojuegoService, times(1)).borrarVideojuego(1L);
    }

    /**
     * El endpoint del hero devuelve el juego con más entradas de la lista.
     */
    @Test
    void obtenerMasResenyado() {
        Videojuego v = new Videojuego();
        v.setMiId(9L);
        when(videojuegoService.obtenerMasResenyado()).thenReturn(v);

        Videojuego result = videojuegoController.obtenerMasResenyado().getBody();

        assertNotNull(result);
        assertEquals(9L, result.getMiId());
        verify(videojuegoService, times(1)).obtenerMasResenyado();
    }

    /**
     * Sin ninguna entrada de lista no hay hero: 404 con mensaje claro en vez
     * de un cuerpo null silencioso.
     */
    @Test
    void obtenerMasResenyadoSinDatosLanzaNoEncontrado() {
        when(videojuegoService.obtenerMasResenyado()).thenReturn(null);

        assertThrows(RecursoNoEncontradoException.class,
                () -> videojuegoController.obtenerMasResenyado());
    }
}
