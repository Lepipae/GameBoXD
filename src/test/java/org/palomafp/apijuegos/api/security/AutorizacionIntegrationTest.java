package org.palomafp.apijuegos.api.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.dto.ListaCompleta;
import org.palomafp.apijuegos.api.modelo.dto.ListaCompartibleDTO;
import org.palomafp.apijuegos.api.modelo.dto.ResenaPublicaDTO;
import org.palomafp.apijuegos.api.modelo.dto.ResumenVideojuego;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.palomafp.apijuegos.api.modelo.enums.Rol;
import org.palomafp.apijuegos.api.repositories.UsuarioRepo;
import org.palomafp.apijuegos.api.services.CompartirService;
import org.palomafp.apijuegos.api.services.ListaService;
import org.palomafp.apijuegos.api.services.ResenaService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Pruebas de autorizacion de la API. Verifican de extremo a extremo la politica
 * de acceso: token -> filtro -> rol -> decision.
 *
 * <p>La configuracion anterior era {@code anyRequest().permitAll()}, asi que
 * cualquier peticion (incluso sin token) podia leer y BORRAR datos.</p>
 */
@SpringBootTest
@AutoConfigureMockMvc
class AutorizacionIntegrationTest {

    private static final int MI_ID_PROPIO = 1;
    private static final int MI_ID_AJENO = 2;

    /** Spring Boot 4 ya no registra un bean ObjectMapper, asi que usamos uno local. */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtUtil jwtUtil;

    @MockitoBean
    private UsuarioRepo usuarioRepo;

    @MockitoBean
    private ListaService listaService;

    @MockitoBean
    private ResenaService resenaService;

    @MockitoBean
    private CompartirService compartirService;

    /**
     * Registra un usuario en el repositorio simulado y devuelve un token JWT real
     * para que el filtro de Spring lo procese de verdad.
     */
    private String tokenPara(String nombre, int miId, Rol rol) {
        Usuario usuario = new Usuario();
        usuario.setNombre(nombre);
        usuario.setContrasenia("clave12345");
        usuario.setRol(rol);
        usuario.setMiId(miId);
        when(usuarioRepo.findByNombre(nombre)).thenReturn(usuario);

        UserDetails detalles = new User(nombre, usuario.getContrasenia(),
                List.of(new SimpleGrantedAuthority("ROLE_" + rol.name())));
        return jwtUtil.generateToken(detalles);
    }

    @BeforeEach
    void setUp() {
        when(usuarioRepo.findByNombre("normal")).thenReturn(null);
    }

    // ------------------------------------------------------------------
    // Lecturas publicas: el catalogo sigue abierto a visitantes
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Anonimo puede ver el catalogo de juegos")
    void anonimoLeeVideojuegos() throws Exception {
        mockMvc.perform(get("/api/videojuegos"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Anonimo puede ver las desarrolladoras")
    void anonimoLeeDesarrolladoras() throws Exception {
        mockMvc.perform(get("/api/desarrolladoras"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Anonimo puede ver un perfil publico de usuario (lo necesita la ficha del juego)")
    void anonimoLeePerfilPublico() throws Exception {
        Usuario usuario = new Usuario();
        usuario.setNombre("revisor");
        usuario.setContrasenia("clave12345");
        usuario.setRol(Rol.usuarioNormal);
        usuario.setMiId(1);
        when(usuarioRepo.findByMiId(1)).thenReturn(usuario);

        mockMvc.perform(get("/api/usuarios/1"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Anonimo puede ver el perfil publico completo con su coleccion")
    void anonimoLeePerfilPublicoCompleto() throws Exception {
        Usuario usuario = new Usuario();
        usuario.setNombre("revisor");
        usuario.setContrasenia("clave12345");
        usuario.setRol(Rol.usuarioNormal);
        usuario.setMiId(1);
        when(usuarioRepo.findByNombre("revisor")).thenReturn(usuario);
        when(listaService.obtener(1)).thenReturn(new ListaCompleta(List.of(), List.of(), List.of()));

        mockMvc.perform(get("/api/usuarios/perfil/revisor"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usuario.nombre").value("revisor"))
                .andExpect(jsonPath("$.lista.entradas").isArray());
    }

    @Test
    @DisplayName("Anonimo puede ver una resena publica por su id")
    void anonimoLeeResenaPublica() throws Exception {
        EntradaLista entrada = new EntradaLista();
        entrada.setMiId(5L);
        entrada.setResenya("Buen juego");
        when(resenaService.obtener(5L)).thenReturn(new ResenaPublicaDTO(
                entrada,
                new ResumenVideojuego(null, 10L, "Hollow Knight", null, 9.0, 1, List.of()),
                null,
                new UsuarioPublicoDTO(1, "ana", null)));

        mockMvc.perform(get("/api/resenas/5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.juego.nombre").value("Hollow Knight"))
                .andExpect(jsonPath("$.autor.nombre").value("ana"));
    }

    @Test
    @DisplayName("Anonimo puede ver el indice de resenas y listas compartibles")
    void anonimoLeeIndicesCompartibles() throws Exception {
        when(resenaService.obtenerTodas()).thenReturn(List.of());
        when(compartirService.obtenerListas()).thenReturn(List.of(
                new ListaCompartibleDTO(new UsuarioPublicoDTO(1, "ana", null), 2, 15, null)));

        mockMvc.perform(get("/api/resenas"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        mockMvc.perform(get("/api/compartir/listas"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].usuario.nombre").value("ana"))
                .andExpect(jsonPath("$[0].totalJuegos").value(2));
    }

    @Test
    @DisplayName("Anonimo NO puede modificar su cuenta ni su contrasenia")
    void anonimoNoActualizaCuenta() throws Exception {
        mockMvc.perform(put("/api/usuarios/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"otro","urlImagen":null}"""))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/usuarios/me/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"contraseniaActual":"clave12345","contraseniaNueva":"nueva12345"}"""))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Un id de usuario inexistente devuelve 404, no 200 con cuerpo vacio")
    void usuarioInexistenteDevuelve404() throws Exception {
        when(usuarioRepo.findByMiId(999)).thenReturn(null);

        mockMvc.perform(get("/api/usuarios/999"))
                .andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------
    // Sonda de disponibilidad: monitores externos y keep-alive de Render
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Anonimo puede hacer ping sin token (monitor de uptime y keep-alive)")
    void anonimoHacePing() throws Exception {
        mockMvc.perform(get("/api/ping"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("\"status\":\"ok\"")))
                // Sin no-store, un CDN podría responder de su caché y la petición
                // no llegaría a Render, que es justo lo que el ping necesita.
                .andExpect(header().string("Cache-Control", containsString("no-store")));

        // Con barra final también: es un error de configuración fácil de cometer
        // en el panel del monitor y no debe convertirse en un 401.
        mockMvc.perform(get("/api/ping/"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("El ping tambien atiende HEAD, que es lo que usan muchos monitores")
    void pingAtiendeHead() throws Exception {
        mockMvc.perform(head("/api/ping"))
                .andExpect(status().isOk());
    }

    // ------------------------------------------------------------------
    // Escrituras: requieren token
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Anonimo NO puede borrar un juego")
    void anonimoNoBorraVideojuego() throws Exception {
        mockMvc.perform(delete("/api/videojuegos/1"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Anonimo NO puede crear un juego")
    void anonimoNoCreaVideojuego() throws Exception {
        mockMvc.perform(post("/api/videojuegos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"X"}"""))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Anonimo NO puede borrar su cuenta")
    void anonimoNoBorraSuCuenta() throws Exception {
        mockMvc.perform(delete("/api/usuarios/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Un usuario normal NO puede crear un juego")
    void usuarioNormalNoCreaVideojuego() throws Exception {
        var token = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);

        mockMvc.perform(post("/api/videojuegos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"X","notaMedia":8,"idDesarrolladora":1}"""))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Un usuario normal NO puede modificar la ficha de un juego")
    void usuarioNormalNoEditaVideojuego() throws Exception {
        var token = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);

        mockMvc.perform(put("/api/videojuegos/1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"X","notaMedia":8,"idDesarrolladora":1}"""))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Anonimo puede incrementar las visualizaciones (la metrica es publica)")
    void anonimoRegistraVisualizacion() throws Exception {
        // El id es tan alto que no existe: el controlador responde 404 tras pasar
        // la seguridad (si el endpoint exigiera token responderia 401).
        mockMvc.perform(post("/api/videojuegos/987654321/visualizaciones"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Anonimo NO puede modificar la ficha de un juego")
    void anonimoNoEditaVideojuego() throws Exception {
        mockMvc.perform(put("/api/videojuegos/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"X","notaMedia":8,"idDesarrolladora":1}"""))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Un usuario normal NO puede crear una desarrolladora")
    void usuarioNormalNoCreaDesarrolladora() throws Exception {
        var token = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);

        mockMvc.perform(post("/api/desarrolladoras")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Estudio X","pais":"Espana"}"""))
                .andExpect(status().isForbidden());
    }

    // ------------------------------------------------------------------
    // Rol de administrador
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Un usuario normal NO puede borrar un juego")
    void usuarioNormalNoBorraVideojuego() throws Exception {
        var token = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);

        mockMvc.perform(delete("/api/videojuegos/1")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Un administrador SI puede borrar un juego")
    void administradorBorraVideojuego() throws Exception {
        var token = tokenPara("admin", MI_ID_PROPIO, Rol.administrador);

        mockMvc.perform(delete("/api/videojuegos/1")
                        .header("Authorization", "Bearer " + token))
                .andExpect(result -> assertNotEquals(
                        403, result.getResponse().getStatus(), "No debe responder 403"));
    }

    @Test
    @DisplayName("El listado de usuarios completo es solo de administradores")
    void listadoDeUsuariosSoloParaAdmins() throws Exception {
        mockMvc.perform(get("/api/usuarios"))
                .andExpect(status().isUnauthorized());

        var tokenNormal = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);
        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenNormal))
                .andExpect(status().isForbidden());

        var tokenAdmin = tokenPara("admin", MI_ID_PROPIO, Rol.administrador);
        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + tokenAdmin))
                .andExpect(result -> assertNotEquals(
                        403, result.getResponse().getStatus(), "No debe responder 403"));
    }

    // ------------------------------------------------------------------
    // Propiedad de las listas
    // ------------------------------------------------------------------

    @Test
    @DisplayName("Un usuario NO puede escribir una entrada en la lista de otro")
    void usuarioNoEscribeEnListaAjena() throws Exception {
        var token = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);

        var cuerpo = objectMapper.writeValueAsString(
                new EntradaLista(9, 10, 7.5, "Reseña", null, 1, MI_ID_AJENO));

        mockMvc.perform(post("/api/lista")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Un usuario NO puede leer la lista de otro")
    void usuarioNoLeeListaAjena() throws Exception {
        var token = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);

        mockMvc.perform(get("/api/lista/" + MI_ID_AJENO)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Un usuario SI puede leer su propia lista")
    void usuarioLeeSuLista() throws Exception {
        var token = tokenPara("normal", MI_ID_PROPIO, Rol.usuarioNormal);

        mockMvc.perform(get("/api/lista/" + MI_ID_PROPIO)
                        .header("Authorization", "Bearer " + token))
                .andExpect(result -> assertNotEquals(
                        403, result.getResponse().getStatus(), "No debe responder 403"));
    }
}
