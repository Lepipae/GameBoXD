package org.palomafp.apijuegos.api.services;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.palomafp.apijuegos.api.modelo.Desarrolladora;
import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.Videojuego;
import org.palomafp.apijuegos.api.modelo.dto.ResenaPublicaDTO;
import org.palomafp.apijuegos.api.modelo.dto.ResumenDesarrolladora;
import org.palomafp.apijuegos.api.modelo.dto.ResumenVideojuego;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

class ResenaServiceTest {

    @Mock
    private EntradaListaService entradaListaService;

    @Mock
    private VideojuegoService videojuegoService;

    @Mock
    private DesarrolladoraService desarrolladoraService;

    @Mock
    private UsuarioService usuarioService;

    @InjectMocks
    private ResenaService resenaService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    private static EntradaLista entrada(long miId, int idUsuario, long idJuego, String resenya) {
        EntradaLista entrada = new EntradaLista();
        entrada.setMiId(miId);
        entrada.setIdUsuario(idUsuario);
        entrada.setIdVideojuego(idJuego);
        entrada.setHorasJugadas(10);
        entrada.setNota(9.0);
        entrada.setResenya(resenya);
        return entrada;
    }

    private static Videojuego juego(long miId, String nombre, int idDev, String url) {
        Videojuego juego = new Videojuego();
        juego.setMiId(miId);
        juego.setNombre(nombre);
        juego.setIdDesarrolladora(idDev);
        juego.setUrlImagen(url);
        juego.setNotaMedia(9.0);
        return juego;
    }

    @Test
    void obtenerDevuelveEntradaJuegoEstudioYAutor() {
        EntradaLista entrada = entrada(5, 1, 10, "Un juegazo");
        Videojuego juego = juego(10, "Hollow Knight", 100, "https://img.test/hollow.jpg");
        Desarrolladora dev = new Desarrolladora();
        dev.setMiId(100);
        dev.setNombre("Team Cherry");
        Usuario autor = new Usuario();
        autor.setMiId(1);
        autor.setNombre("ana");
        autor.setUrlImagen("https://img.test/ana.png");

        when(entradaListaService.findById(5)).thenReturn(entrada);
        when(videojuegoService.obtenerPorId(10)).thenReturn(juego);
        when(desarrolladoraService.obtenerPorId(100)).thenReturn(dev);
        when(usuarioService.obtenerPorMiId(1)).thenReturn(autor);

        ResenaPublicaDTO resena = resenaService.obtener(5);

        assertNotNull(resena);
        assertEquals("Un juegazo", resena.entrada().getResenya());
        assertEquals("Hollow Knight", resena.juego().nombre());
        assertEquals("Team Cherry", resena.desarrolladora().nombre());
        assertEquals("ana", resena.autor().nombre());
    }

    @Test
    void obtenerDevuelveNullSiNoExisteSinTextoOSinJuego() {
        when(entradaListaService.findById(1)).thenReturn(null);
        assertNull(resenaService.obtener(1));

        when(entradaListaService.findById(2)).thenReturn(entrada(2, 1, 10, "   "));
        assertNull(resenaService.obtener(2));

        when(entradaListaService.findById(3)).thenReturn(entrada(3, 1, 10, "Texto"));
        when(videojuegoService.obtenerPorId(10)).thenReturn(null);
        assertNull(resenaService.obtener(3));

        when(entradaListaService.findById(4)).thenReturn(entrada(4, 1, 10, null));
        assertNull(resenaService.obtener(4));
    }

    @Test
    void obtenerSinDesarrolladoraNiAutorUsaDatosPorDefecto() {
        EntradaLista entrada = entrada(5, 1, 10, "Bueno");
        Videojuego juego = juego(10, "Celeste", 0, null);
        when(entradaListaService.findById(5)).thenReturn(entrada);
        when(videojuegoService.obtenerPorId(10)).thenReturn(juego);
        when(usuarioService.obtenerPorMiId(1)).thenReturn(null);

        ResenaPublicaDTO resena = resenaService.obtener(5);

        assertNotNull(resena);
        assertNull(resena.desarrolladora());
        assertEquals(ResenaService.USUARIO_ANONIMO, resena.autor().nombre());
        verify(desarrolladoraService, never()).obtenerPorId(anyInt());
    }

    @Test
    void obtenerTodasFiltraReseniasVaciasYResuelveEnLote() {
        EntradaLista primera = entrada(5, 1, 10, "Bueno");
        EntradaLista vacia = entrada(6, 2, 10, "  ");
        EntradaLista segunda = entrada(7, 3, 20, "Genial");
        when(entradaListaService.obtenerTodas()).thenReturn(List.of(primera, vacia, segunda));

        when(videojuegoService.resumenPorIds(anyList())).thenReturn(List.of(
                new ResumenVideojuego(null, 10L, "Hollow Knight", "https://img.test/hollow.jpg", 9.0, 100, List.of()),
                new ResumenVideojuego(null, 20L, "Celeste", null, 9.0, 0, List.of())
        ));
        when(desarrolladoraService.obtenerResumenesPorIds(List.of(100)))
                .thenReturn(List.of(new ResumenDesarrolladora(100, "Team Cherry")));
        when(usuarioService.obtenerPublicosPorIds(List.of(1, 3)))
                .thenReturn(List.of(new UsuarioPublicoDTO(1, "ana", null)));

        List<ResenaPublicaDTO> resenas = resenaService.obtenerTodas();

        assertEquals(2, resenas.size());
        assertEquals(7L, resenas.get(0).entrada().getMiId());
        assertEquals("Celeste", resenas.get(0).juego().nombre());
        assertNull(resenas.get(0).desarrolladora());
        assertEquals(ResenaService.USUARIO_ANONIMO, resenas.get(0).autor().nombre());
        assertEquals(5L, resenas.get(1).entrada().getMiId());
        assertEquals("Team Cherry", resenas.get(1).desarrolladora().nombre());
        assertEquals("ana", resenas.get(1).autor().nombre());
        verify(usuarioService, times(1)).obtenerPublicosPorIds(anyList());
        verify(desarrolladoraService, times(1)).obtenerResumenesPorIds(anyList());
    }

    @Test
    void obtenerTodasDevuelveListaVaciaSiNoHayResenias() {
        when(entradaListaService.obtenerTodas()).thenReturn(List.of(entrada(1, 1, 10, "")));
        assertTrue(resenaService.obtenerTodas().isEmpty());
        verifyNoInteractions(videojuegoService, desarrolladoraService, usuarioService);
    }
}
