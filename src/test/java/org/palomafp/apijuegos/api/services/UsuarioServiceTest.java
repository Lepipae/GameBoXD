package org.palomafp.apijuegos.api.services;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.palomafp.apijuegos.api.excepciones.RecursoDuplicadoException;
import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.enums.Rol;
import org.palomafp.apijuegos.api.repositories.UsuarioRepo;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.*;

class UsuarioServiceTest {

    @Mock
    private UsuarioRepo usuarioRepo;

    @Mock
    private EntradaListaService entradaListaService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UsuarioService usuarioService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void obtenerTodos() {
        Usuario u1 = new Usuario();
        Usuario u2 = new Usuario();
        when(usuarioRepo.findAll()).thenReturn(Arrays.asList(u1, u2));

        List<Usuario> resultado = usuarioService.obtenerTodos();
        assertEquals(2, resultado.size());
        verify(usuarioRepo, times(1)).findAll();
    }

    @Test
    void obtenerPorMiId() {
        Usuario u = new Usuario();
        u.setMiId(1);
        when(usuarioRepo.findByMiId(1)).thenReturn(u);

        Usuario resultado = usuarioService.obtenerPorMiId(1);
        assertNotNull(resultado);
        assertEquals(1, resultado.getMiId());
        verify(usuarioRepo, times(1)).findByMiId(1);
    }

    @Test
    void obtenerPorId() {
        Usuario u = new Usuario();
        u.setId("abc");
        when(usuarioRepo.findById("abc")).thenReturn(Optional.of(u));

        Usuario resultado = usuarioService.obtenerPorId("abc");
        assertNotNull(resultado);
        assertEquals("abc", resultado.getId());

        when(usuarioRepo.findById("def")).thenReturn(Optional.empty());
        assertNull(usuarioService.obtenerPorId("def"));
    }

    @Test
    void obtenerPorNombre() {
        Usuario u = new Usuario();
        u.setNombre("Test");
        when(usuarioRepo.findByNombre("Test")).thenReturn(u);

        Usuario resultado = usuarioService.obtenerPorNombre("Test");
        assertNotNull(resultado);
        assertEquals("Test", resultado.getNombre());
    }

    @Test
    void borrarPorMiId() {
        doNothing().when(usuarioRepo).deleteByMiId(1);
        usuarioService.borrarPorMiId(1);
        verify(usuarioRepo, times(1)).deleteByMiId(1);
    }

    @Test
    void guardarNuevoUsuarioExito() {
        Usuario nuevo = new Usuario();
        nuevo.setNombre("Nuevo");

        Usuario ultimo = new Usuario();
        ultimo.setMiId(5);

        when(usuarioRepo.encontrarUltimoId()).thenReturn(ultimo);
        when(usuarioRepo.findByNombre("Nuevo")).thenReturn(null);
        when(usuarioRepo.save(any(Usuario.class))).thenReturn(nuevo);

        Usuario resultado = usuarioService.guardar(nuevo);
        assertEquals(6, nuevo.getMiId());
        assertNotNull(resultado);
        verify(usuarioRepo).save(nuevo);
    }

    @Test
    void guardarNuevoUsuarioSinUltimo() {
        Usuario nuevo = new Usuario();
        nuevo.setNombre("Nuevo");

        when(usuarioRepo.encontrarUltimoId()).thenReturn(null);
        when(usuarioRepo.findByNombre("Nuevo")).thenReturn(null);
        when(usuarioRepo.save(any(Usuario.class))).thenReturn(nuevo);

        Usuario resultado = usuarioService.guardar(nuevo);
        assertEquals(1, nuevo.getMiId());
        assertNotNull(resultado);
        verify(usuarioRepo).save(nuevo);
    }

    @Test
    void guardarNuevoUsuarioNombreExistenteLanzaExcepcion() {
        Usuario nuevo = new Usuario();
        nuevo.setNombre("Existente");

        Usuario existente = new Usuario();
        existente.setNombre("Existente");

        when(usuarioRepo.encontrarUltimoId()).thenReturn(null);
        when(usuarioRepo.findByNombre("Existente")).thenReturn(existente);

        assertThrows(IllegalArgumentException.class, () -> usuarioService.guardar(nuevo));
        verify(usuarioRepo, never()).save(any(Usuario.class));
    }

    @Test
    void actualizarUsuarioExistenteExito() {
        Usuario aActualizar = new Usuario();
        aActualizar.setId("1");
        aActualizar.setNombre("Actualizado");

        when(usuarioRepo.findByNombre("Actualizado")).thenReturn(null);
        when(usuarioRepo.save(any(Usuario.class))).thenReturn(aActualizar);

        Usuario resultado = usuarioService.guardar(aActualizar);
        assertNotNull(resultado);
        verify(usuarioRepo).save(aActualizar);
    }

    @Test
    void actualizarUsuarioConNombreDeOtroLanzaExcepcion() {
        Usuario aActualizar = new Usuario();
        aActualizar.setId("1");
        aActualizar.setNombre("Ocupado");

        Usuario otro = new Usuario();
        otro.setId("2");
        otro.setNombre("Ocupado");

        when(usuarioRepo.findByNombre("Ocupado")).thenReturn(otro);

        assertThrows(IllegalArgumentException.class, () -> usuarioService.guardar(aActualizar));
        verify(usuarioRepo, never()).save(any(Usuario.class));
    }

    @Test
    void actualizarUsuarioConSuMismoNombreExito() {
        Usuario aActualizar = new Usuario();
        aActualizar.setId("1");
        aActualizar.setNombre("Mismo");

        Usuario mismo = new Usuario();
        mismo.setId("1");
        mismo.setNombre("Mismo");

        when(usuarioRepo.findByNombre("Mismo")).thenReturn(mismo);
        when(usuarioRepo.save(any(Usuario.class))).thenReturn(aActualizar);

        Usuario resultado = usuarioService.guardar(aActualizar);
        assertNotNull(resultado);
        verify(usuarioRepo).save(aActualizar);
    }

    @Test
    void guardarNuevoUsuarioEncriptaContrasenia() {
        Usuario nuevo = new Usuario();
        nuevo.setNombre("NuevoConPass");
        nuevo.setContrasenia("12345678");

        when(passwordEncoder.encode("12345678")).thenReturn("$2a$10$encodedPasswordHash");
        when(usuarioRepo.encontrarUltimoId()).thenReturn(null);
        when(usuarioRepo.findByNombre("NuevoConPass")).thenReturn(null);
        when(usuarioRepo.save(any(Usuario.class))).thenReturn(nuevo);

        usuarioService.guardar(nuevo);
        
        verify(passwordEncoder).encode("12345678");
        assertEquals("$2a$10$encodedPasswordHash", nuevo.getContrasenia());
    }

    @Test
    void guardarUsuarioConHashBcrypt2bNoLoReencripta() {
        Usuario nuevo = new Usuario();
        nuevo.setNombre("Hash2b");
        nuevo.setContrasenia("$2b$10$abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ01234");

        when(usuarioRepo.encontrarUltimoId()).thenReturn(null);
        when(usuarioRepo.findByNombre("Hash2b")).thenReturn(null);
        when(usuarioRepo.save(any(Usuario.class))).thenReturn(nuevo);

        usuarioService.guardar(nuevo);

        verifyNoInteractions(passwordEncoder);
    }

    @Test
    void actualizarUsuarioConservaRolYMiIdGuardados() {
        Usuario guardado = new Usuario();
        guardado.setId("1");
        guardado.setNombre("Ana");
        guardado.setRol(Rol.administrador);
        guardado.setMiId(5);

        Usuario entrante = new Usuario();
        entrante.setId("1");
        entrante.setNombre("Ana");
        entrante.setRol(Rol.usuarioNormal);
        entrante.setMiId(0);

        when(usuarioRepo.findById("1")).thenReturn(Optional.of(guardado));
        when(usuarioRepo.findByNombre("Ana")).thenReturn(guardado);
        when(usuarioRepo.save(any(Usuario.class))).thenReturn(entrante);

        usuarioService.guardar(entrante);

        assertEquals(Rol.administrador, entrante.getRol());
        assertEquals(5, entrante.getMiId());
    }

    @Test
    void borrarCuentaBorraUsuarioYSusEntradas() {
        Usuario u = new Usuario();
        u.setMiId(3);
        when(usuarioRepo.findByMiId(3)).thenReturn(u);

        usuarioService.borrarCuenta(3);

        verify(entradaListaService, times(1)).borrarPorUsuario(3);
        verify(usuarioRepo, times(1)).deleteByMiId(3);
    }

    @Test
    void borrarCuentaInexistenteLanzaRecursoNoEncontrado() {
        when(usuarioRepo.findByMiId(99)).thenReturn(null);

        assertThrows(RecursoNoEncontradoException.class, () -> usuarioService.borrarCuenta(99));
        verify(entradaListaService, never()).borrarPorUsuario(anyInt());
        verify(usuarioRepo, never()).deleteByMiId(anyInt());
    }

    @Test
    void actualizarPerfilCambiaNombreYUrlSinTocarContrasenia() {
        Usuario usuario = new Usuario();
        usuario.setMiId(7);
        usuario.setNombre("ana");
        usuario.setContrasenia("$2a$10$hashOriginal");
        usuario.setRol(Rol.usuarioNormal);
        when(usuarioRepo.findByMiId(7)).thenReturn(usuario);
        when(usuarioRepo.findByNombre("ana2")).thenReturn(null);
        when(usuarioRepo.save(usuario)).thenReturn(usuario);

        Usuario resultado = usuarioService.actualizarPerfil(7, "  ana2  ", "https://ejemplo.com/a.png");

        assertEquals("ana2", resultado.getNombre());
        assertEquals("https://ejemplo.com/a.png", resultado.getUrlImagen());
        assertEquals("$2a$10$hashOriginal", resultado.getContrasenia());
        verify(usuarioRepo, times(1)).save(usuario);
    }

    @Test
    void actualizarPerfilConNombreDeOtroLanzaDuplicado() {
        Usuario usuario = new Usuario();
        usuario.setMiId(7);
        usuario.setNombre("ana");
        Usuario otro = new Usuario();
        otro.setMiId(8);
        otro.setNombre("ana2");
        when(usuarioRepo.findByMiId(7)).thenReturn(usuario);
        when(usuarioRepo.findByNombre("ana2")).thenReturn(otro);

        assertThrows(RecursoDuplicadoException.class,
                () -> usuarioService.actualizarPerfil(7, "ana2", null));
        verify(usuarioRepo, never()).save(any(Usuario.class));
    }

    @Test
    void actualizarPerfilConUrlInvalidaLanzaIllegalArgument() {
        Usuario usuario = new Usuario();
        usuario.setMiId(7);
        usuario.setNombre("ana");
        when(usuarioRepo.findByMiId(7)).thenReturn(usuario);
        when(usuarioRepo.findByNombre("ana2")).thenReturn(null);

        assertThrows(IllegalArgumentException.class,
                () -> usuarioService.actualizarPerfil(7, "ana2", "no-es-url"));
        verify(usuarioRepo, never()).save(any(Usuario.class));
    }

    @Test
    void actualizarPerfilInexistenteLanzaNoEncontrado() {
        when(usuarioRepo.findByMiId(99)).thenReturn(null);

        assertThrows(RecursoNoEncontradoException.class,
                () -> usuarioService.actualizarPerfil(99, "ana", null));
    }

    @Test
    void cambiarContraseniaCodificaLaNuevaSiLaActualCoincide() {
        Usuario usuario = new Usuario();
        usuario.setMiId(7);
        usuario.setNombre("ana");
        usuario.setContrasenia("$2a$10$hashActual");
        when(usuarioRepo.findByMiId(7)).thenReturn(usuario);
        when(passwordEncoder.matches("actual123", "$2a$10$hashActual")).thenReturn(true);
        when(passwordEncoder.encode("nueva12345")).thenReturn("$2a$10$hashNuevo");

        usuarioService.cambiarContrasenia(7, "actual123", "nueva12345");

        assertEquals("$2a$10$hashNuevo", usuario.getContrasenia());
        verify(usuarioRepo, times(1)).save(usuario);
    }

    @Test
    void cambiarContraseniaConActualIncorrectaNoGuarda() {
        Usuario usuario = new Usuario();
        usuario.setMiId(7);
        usuario.setNombre("ana");
        usuario.setContrasenia("$2a$10$hashActual");
        when(usuarioRepo.findByMiId(7)).thenReturn(usuario);
        when(passwordEncoder.matches("mala12345", "$2a$10$hashActual")).thenReturn(false);

        assertThrows(IllegalArgumentException.class,
                () -> usuarioService.cambiarContrasenia(7, "mala12345", "nueva12345"));
        verify(usuarioRepo, never()).save(any(Usuario.class));
        verify(passwordEncoder, never()).encode(any());
    }

    @Test
    void cambiarContraseniaInexistenteLanzaNoEncontrado() {
        when(usuarioRepo.findByMiId(99)).thenReturn(null);

        assertThrows(RecursoNoEncontradoException.class,
                () -> usuarioService.cambiarContrasenia(99, "actual123", "nueva12345"));
    }
}
