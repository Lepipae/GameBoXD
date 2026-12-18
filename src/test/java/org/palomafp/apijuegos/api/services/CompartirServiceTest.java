package org.palomafp.apijuegos.api.services;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.dto.ListaCompartibleDTO;
import org.palomafp.apijuegos.api.modelo.dto.ResumenVideojuego;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

class CompartirServiceTest {

    @Mock
    private UsuarioService usuarioService;

    @Mock
    private EntradaListaService entradaListaService;

    @Mock
    private VideojuegoService videojuegoService;

    @InjectMocks
    private CompartirService compartirService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    private static Usuario usuario(int miId, String nombre, String urlImagen) {
        Usuario usuario = new Usuario();
        usuario.setMiId(miId);
        usuario.setNombre(nombre);
        usuario.setUrlImagen(urlImagen);
        return usuario;
    }

    private static EntradaLista entrada(long miId, int idUsuario, long idJuego, int horas) {
        EntradaLista entrada = new EntradaLista();
        entrada.setMiId(miId);
        entrada.setIdUsuario(idUsuario);
        entrada.setIdVideojuego(idJuego);
        entrada.setHorasJugadas(horas);
        return entrada;
    }

    @Test
    void obtenerListasAgregaJuegosHorasYPortadaYOrdenaPorNombre() {
        Usuario luis = usuario(2, "luis", null);
        Usuario ana = usuario(1, "ana", "https://img.test/ana.png");
        Usuario sinNombre = mock(Usuario.class);
        when(sinNombre.getNombre()).thenReturn("  ");
        when(usuarioService.obtenerTodos()).thenReturn(List.of(luis, ana, sinNombre));

        EntradaLista e1 = entrada(1, 1, 10, 10);
        EntradaLista e2 = entrada(2, 1, 20, 5);
        when(entradaListaService.obtenerTodas()).thenReturn(List.of(e1, e2));

        when(videojuegoService.resumenPorIds(anyList())).thenReturn(List.of(
                new ResumenVideojuego(null, 10L, "Hollow Knight", null, 9.0, 1, List.of()),
                new ResumenVideojuego(null, 20L, "Celeste", "https://img.test/celeste.jpg", 9.0, 2, List.of())
        ));

        List<ListaCompartibleDTO> listas = compartirService.obtenerListas();

        assertEquals(2, listas.size());
        assertEquals("ana", listas.get(0).usuario().nombre());
        assertEquals(2, listas.get(0).totalJuegos());
        assertEquals(15, listas.get(0).horasJugadas());
        assertEquals("https://img.test/celeste.jpg", listas.get(0).portada());
        assertEquals("luis", listas.get(1).usuario().nombre());
        assertEquals(0, listas.get(1).totalJuegos());
        assertEquals(0, listas.get(1).horasJugadas());
        assertNull(listas.get(1).portada());
    }

    @Test
    void obtenerListasIgnoraPortadasQueNoSonHttp() {
        when(usuarioService.obtenerTodos()).thenReturn(List.of(usuario(1, "ana", null)));
        when(entradaListaService.obtenerTodas()).thenReturn(List.of(entrada(1, 1, 10, 3)));
        when(videojuegoService.resumenPorIds(anyList())).thenReturn(List.of(
                new ResumenVideojuego(null, 10L, "Juego", "ftp://imagen.test/x.jpg", 8.0, 1, List.of())
        ));

        List<ListaCompartibleDTO> listas = compartirService.obtenerListas();

        assertEquals(1, listas.size());
        assertNull(listas.get(0).portada());
        assertNull(listas.get(0).usuario().urlImagen());
    }

    @Test
    void obtenerListasSinUsuariosDevuelveListaVacia() {
        when(usuarioService.obtenerTodos()).thenReturn(List.of());
        when(entradaListaService.obtenerTodas()).thenReturn(List.of());

        assertTrue(compartirService.obtenerListas().isEmpty());
        verifyNoInteractions(videojuegoService);
    }
}
