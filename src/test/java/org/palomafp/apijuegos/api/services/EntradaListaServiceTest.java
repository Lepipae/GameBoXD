package org.palomafp.apijuegos.api.services;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.mockito.Spy;
import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.Videojuego;
import org.palomafp.apijuegos.api.modelo.dto.ConteoJuego;
import org.palomafp.apijuegos.api.repositories.EntradaListaRepo;
import org.palomafp.apijuegos.api.repositories.VideojuegoRepo;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class EntradaListaServiceTest {

    @Mock
    private EntradaListaRepo entradaListaRepo;

    @Mock
    private VideojuegoRepo videojuegoRepo;

    /** Caché real: es barata y así se prueba también la invalidación. */
    @Spy
    private CacheTemporal cacheTemporal = new CacheTemporal();

    @InjectMocks
    private EntradaListaService entradaListaService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void findByIdUsuario() {
        EntradaLista e = new EntradaLista();
        when(entradaListaRepo.findByIdUsuario(1)).thenReturn(Arrays.asList(e));

        List<EntradaLista> result = entradaListaService.findByIdUsuario(1);
        assertEquals(1, result.size());
        verify(entradaListaRepo, times(1)).findByIdUsuario(1);
    }

    @Test
    void obtenerTodasDevuelveLasEntradasDelRepositorio() {
        EntradaLista e = new EntradaLista();
        when(entradaListaRepo.findAll()).thenReturn(List.of(e));

        List<EntradaLista> result = entradaListaService.obtenerTodas();

        assertEquals(1, result.size());
        verify(entradaListaRepo).findAll();
    }

    @Test
    void findById() {
        EntradaLista e = new EntradaLista();
        e.setMiId(1L);
        when(entradaListaRepo.findByMiId(1L)).thenReturn(e);

        EntradaLista result = entradaListaService.findById(1L);
        assertNotNull(result);
        assertEquals(1L, result.getMiId());
    }

    @Test
    void guardarNuevoExito() {
        EntradaLista nuevo = new EntradaLista();

        EntradaLista ultimo = new EntradaLista();
        ultimo.setMiId(5L);

        when(entradaListaRepo.encontrarUltimoId()).thenReturn(ultimo);
        when(entradaListaRepo.save(any(EntradaLista.class))).thenReturn(nuevo);

        entradaListaService.guardar(nuevo);
        assertEquals(6L, nuevo.getMiId());
        verify(entradaListaRepo).save(nuevo);
    }

    @Test
    void guardarNuevoSinUltimo() {
        EntradaLista nuevo = new EntradaLista();

        when(entradaListaRepo.encontrarUltimoId()).thenReturn(null);
        when(entradaListaRepo.save(any(EntradaLista.class))).thenReturn(nuevo);

        entradaListaService.guardar(nuevo);
        assertEquals(1L, nuevo.getMiId());
        verify(entradaListaRepo).save(nuevo);
    }

    @Test
    void guardarExistente() {
        EntradaLista existente = new EntradaLista();
        existente.setId("1");

        when(entradaListaRepo.save(any(EntradaLista.class))).thenReturn(existente);

        entradaListaService.guardar(existente);
        verify(entradaListaRepo, never()).encontrarUltimoId();
        verify(entradaListaRepo).save(existente);
    }

    @Test
    void borrarEntrada() {
        EntradaLista e = new EntradaLista();
        e.setIdVideojuego(1L);
        when(entradaListaRepo.findByMiId(1L)).thenReturn(e);
        doNothing().when(entradaListaRepo).deleteByMiId(1L);
        entradaListaService.borrarEntrada(1);
        verify(entradaListaRepo, times(1)).deleteByMiId(1L);
    }

    @Test
    void borrarPorVideojuego() {
        doNothing().when(entradaListaRepo).deleteByIdVideojuego(1L);
        entradaListaService.borrarPorVideojuego(1L);
        verify(entradaListaRepo, times(1)).deleteByIdVideojuego(1L);
    }

    /**
     * El hero del index debe mostrar el juego lider que devuelve la agregación,
     * sin traer todas las entradas a memoria.
     */
    @Test
    void juegoConMasEntradasDevuelveElJuegoLider() {
        when(entradaListaRepo.juegoConMasEntradas())
                .thenReturn(List.of(new ConteoJuego(1L, 3L)));

        Videojuego lider = new Videojuego();
        lider.setMiId(1L);
        when(videojuegoRepo.findByMiId(1L)).thenReturn(lider);

        Videojuego result = entradaListaService.juegoConMasEntradas();

        assertSame(lider, result);
        verify(videojuegoRepo, times(1)).findByMiId(1L);
        // La optimización clave: ya no se descarga la colección de entradas.
        verify(entradaListaRepo, never()).findAll();
    }

    /**
     * Sin ninguna entrada de lista no hay candidato al hero: null y sin tocar
     * el repositorio de videojuegos.
     */
    @Test
    void juegoConMasEntradasSinEntradasDevuelveNull() {
        when(entradaListaRepo.juegoConMasEntradas()).thenReturn(List.of());

        assertNull(entradaListaService.juegoConMasEntradas());
        verify(videojuegoRepo, never()).findByMiId(anyLong());
    }

    /**
     * El desempate lo resuelve MongoDB (orden por total y luego por id); el
     * servicio se limita a usar la primera fila.
     */
    @Test
    void juegoConMasEntradasUsaLaPrimeraFilaDeLaAgregacion() {
        when(entradaListaRepo.juegoConMasEntradas())
                .thenReturn(List.of(new ConteoJuego(3L, 1L)));

        Videojuego lider = new Videojuego();
        lider.setMiId(3L);
        when(videojuegoRepo.findByMiId(3L)).thenReturn(lider);

        Videojuego result = entradaListaService.juegoConMasEntradas();

        assertSame(lider, result);
        verify(videojuegoRepo, never()).findByMiId(7L);
    }

    /**
     * Entrada de lista de prueba con el juego y usuario indicados.
     *
     * @param idVideojuego Id del videojuego de la entrada.
     * @param idUsuario    Id del usuario de la entrada.
     * @return Entrada lista sin texto de reseña (para probar que igual cuenta).
     */
    private EntradaLista entrada(long idVideojuego, int idUsuario) {
        EntradaLista entrada = new EntradaLista();
        entrada.setIdVideojuego(idVideojuego);
        entrada.setIdUsuario(idUsuario);
        entrada.setResenya(null);
        return entrada;
    }
}
