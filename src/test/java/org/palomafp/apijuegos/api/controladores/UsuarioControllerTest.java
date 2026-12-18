package org.palomafp.apijuegos.api.controladores;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.dto.ActualizarPerfilRequest;
import org.palomafp.apijuegos.api.modelo.dto.CambiarContraseniaRequest;
import org.palomafp.apijuegos.api.modelo.dto.ListaCompleta;
import org.palomafp.apijuegos.api.modelo.dto.PerfilActualizadoDTO;
import org.palomafp.apijuegos.api.modelo.dto.PerfilPublicoDTO;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.palomafp.apijuegos.api.modelo.enums.Rol;
import org.palomafp.apijuegos.api.security.JwtUtil;
import org.palomafp.apijuegos.api.security.UsuarioAutenticado;
import org.palomafp.apijuegos.api.services.ListaService;
import org.palomafp.apijuegos.api.services.UsuarioService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class UsuarioControllerTest {

    @Mock
    private UsuarioService usuarioService;

    @Mock
    private ListaService listaService;

    @Mock
    private JwtUtil jwtUtil;

    @InjectMocks
    private UsuarioController usuarioController;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void obtenerTodos() {
        Usuario u = new Usuario();
        when(usuarioService.obtenerTodos()).thenReturn(Arrays.asList(u));

        List<Usuario> result = usuarioController.obtenerTodos();
        assertEquals(1, result.size());
        verify(usuarioService, times(1)).obtenerTodos();
    }

    @Test
    void obtenerUsuarioPorId() {
        Usuario u = new Usuario();
        when(usuarioService.obtenerPorMiId(1)).thenReturn(u);

        UsuarioPublicoDTO result = usuarioController.obtenerUsuarioPorId(1);
        assertNotNull(result);
        verify(usuarioService, times(1)).obtenerPorMiId(1);
    }

    @Test
    void obtenerUsuarioPorNombre() {
        Usuario u = new Usuario();
        when(usuarioService.obtenerPorNombre("Test")).thenReturn(u);

        UsuarioPublicoDTO result = usuarioController.obtenerUsuarioPorNombre("Test");
        assertNotNull(result);
        verify(usuarioService, times(1)).obtenerPorNombre("Test");
    }

    @Test
    void borrarUsuarioPorMiId() {
        doNothing().when(usuarioService).borrarPorMiId(1);
        usuarioController.borrarUsuarioPorMiId(1);
        verify(usuarioService, times(1)).borrarPorMiId(1);
    }

    @Test
    void guardar() {
        Usuario u = new Usuario();
        when(usuarioService.guardar(u)).thenReturn(u);

        Usuario result = usuarioController.guardar(u, null);
        assertNotNull(result);
        verify(usuarioService, times(1)).guardar(u);
    }

    @Test
    void guardarActualizacionSinAutenticarLanzaAccessDenied() {
        Usuario u = new Usuario();
        u.setId("1");

        assertThrows(AccessDeniedException.class, () -> usuarioController.guardar(u, null));
        verify(usuarioService, never()).guardar(any(Usuario.class));
    }

    @Test
    void borrarMiCuentaUsaElMiIdDelPrincipal() {
        var principal = new UsuarioAutenticado(
                "ana", "", List.of(new SimpleGrantedAuthority("ROLE_usuarioNormal")), 7);
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(principal);

        ResponseEntity<Void> respuesta = usuarioController.borrarMiCuenta(auth);

        assertEquals(204, respuesta.getStatusCode().value());
        verify(usuarioService, times(1)).borrarCuenta(7);
    }

    @Test
    void perfilPublicoDevuelveUsuarioYLista() {
        Usuario u = new Usuario();
        u.setMiId(7);
        u.setNombre("Ana");
        u.setRol(Rol.usuarioNormal);
        when(usuarioService.obtenerPorNombre("Ana")).thenReturn(u);
        ListaCompleta lista = new ListaCompleta(List.of(), List.of(), List.of());
        when(listaService.obtener(7)).thenReturn(lista);

        PerfilPublicoDTO perfil = usuarioController.perfilPublico("Ana");

        assertEquals(7, perfil.usuario().miId());
        assertEquals("Ana", perfil.usuario().nombre());
        assertEquals(lista, perfil.lista());
        verify(listaService, times(1)).obtener(7);
    }

    @Test
    void perfilPublicoInexistenteLanzaNoEncontrado() {
        when(usuarioService.obtenerPorNombre("Nadie")).thenReturn(null);

        assertThrows(org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException.class,
                () -> usuarioController.perfilPublico("Nadie"));
        verify(listaService, never()).obtener(anyInt());
    }

    @Test
    void actualizarMiCuentaRenuevaTokenYDevuelvePerfil() {
        var principal = new UsuarioAutenticado(
                "ana", "", List.of(new SimpleGrantedAuthority("ROLE_usuarioNormal")), 7);
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(principal);

        Usuario actualizado = new Usuario();
        actualizado.setMiId(7);
        actualizado.setNombre("ana2");
        actualizado.setUrlImagen("https://ejemplo.com/ana.png");
        actualizado.setRol(Rol.usuarioNormal);
        when(usuarioService.actualizarPerfil(7, "ana2", "https://ejemplo.com/ana.png"))
                .thenReturn(actualizado);
        when(jwtUtil.generateToken(any(UsuarioAutenticado.class))).thenReturn("jwt-nuevo");

        PerfilActualizadoDTO resultado = usuarioController.actualizarMiCuenta(
                new ActualizarPerfilRequest("ana2", "https://ejemplo.com/ana.png"), auth);

        assertEquals("jwt-nuevo", resultado.jwt());
        assertEquals("usuarioNormal", resultado.rol());
        assertEquals("ana2", resultado.usuario().nombre());
        assertEquals("https://ejemplo.com/ana.png", resultado.usuario().urlImagen());
        verify(usuarioService, times(1)).actualizarPerfil(7, "ana2", "https://ejemplo.com/ana.png");
        verify(jwtUtil, times(1)).generateToken(any(UsuarioAutenticado.class));
    }

    @Test
    void actualizarMiCuentaSinAutenticarLanzaAccessDenied() {
        assertThrows(AccessDeniedException.class, () -> usuarioController.actualizarMiCuenta(
                new ActualizarPerfilRequest("ana2", null), null));
        verify(usuarioService, never()).actualizarPerfil(anyInt(), any(), any());
    }

    @Test
    void cambiarMiContraseniaDevuelve204() {
        var principal = new UsuarioAutenticado(
                "ana", "", List.of(new SimpleGrantedAuthority("ROLE_usuarioNormal")), 7);
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(principal);

        ResponseEntity<Void> respuesta = usuarioController.cambiarMiContrasenia(
                new CambiarContraseniaRequest("actual123", "nueva12345"), auth);

        assertEquals(204, respuesta.getStatusCode().value());
        verify(usuarioService, times(1)).cambiarContrasenia(7, "actual123", "nueva12345");
    }
}
