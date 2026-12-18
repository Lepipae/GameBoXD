package org.palomafp.apijuegos.api.controladores;

import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.dto.ActualizarPerfilRequest;
import org.palomafp.apijuegos.api.modelo.dto.CambiarContraseniaRequest;
import org.palomafp.apijuegos.api.modelo.dto.PerfilActualizadoDTO;
import org.palomafp.apijuegos.api.modelo.dto.PerfilPublicoDTO;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.palomafp.apijuegos.api.modelo.enums.Rol;
import org.palomafp.apijuegos.api.security.JwtUtil;
import org.palomafp.apijuegos.api.security.UsuarioAutenticado;
import org.palomafp.apijuegos.api.services.ListaService;
import org.palomafp.apijuegos.api.services.UsuarioService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/**
 * Controlador de la clase usuario que interactua con la clase
 * usuarioService para insertar eliminar y revisar datos
 * @author Andrés López
 */
@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioService usuarioService;
    private final ListaService listaService;
    private final JwtUtil jwtUtil;

    /**
     * Inyección por constructor: las dependencias quedan {@code final}.
     *
     * @param usuarioService Servicio de usuarios.
     * @param listaService   Composición de la colección para el perfil público.
     * @param jwtUtil        Emisión del token renovado al cambiar el nombre.
     */
    public UsuarioController(UsuarioService usuarioService, ListaService listaService, JwtUtil jwtUtil) {
        this.usuarioService = usuarioService;
        this.listaService = listaService;
        this.jwtUtil = jwtUtil;
    }

    /**
     * Metodo que devuelve todos los usuarios en la base de datos
     * @return  Lista conteniendo todos los usuarios
     */
    @GetMapping
    @PreAuthorize("hasRole('administrador')")
    public List<Usuario> obtenerTodos() {
        return usuarioService.obtenerTodos();
    }

    /**
     * Metodo que devuelve un usuario asociado a su id interno
     * @param miId  Id interno de la base de datos
     * @return      Usuario asociado a ese id
     */
    @GetMapping("/{miId}")
    public UsuarioPublicoDTO obtenerUsuarioPorId(@PathVariable int miId) {
        var usuario = usuarioService.obtenerPorMiId(miId);
        if (usuario == null) {
            throw new RecursoNoEncontradoException("No existe ningun usuario con el id " + miId);
        }
        return new UsuarioPublicoDTO(usuario.getMiId(), usuario.getNombre(), usuario.getUrlImagen());
    }

    /**
     * Metodo que devuelve un usuario con el nombre indicado
     * @param nombre    Nombre del usuario que se busca
     * @return          Usuario con el nombre asociado
     */
    @GetMapping("/nombre/{nombre}")
    public UsuarioPublicoDTO obtenerUsuarioPorNombre(@PathVariable String nombre) {
        var usuario = usuarioService.obtenerPorNombre(nombre);
        if (usuario == null) {
            throw new RecursoNoEncontradoException("No existe ningun usuario llamado " + nombre);
        }
        return new UsuarioPublicoDTO(usuario.getMiId(), usuario.getNombre(), usuario.getUrlImagen());
    }

    /**
     * Perfil público de un usuario: datos visibles y su colección completa.
     *
     * <p>Es público a propósito para que cualquier visitante pueda consultar
     * la colección y las reseñas de un autor sin iniciar sesión.</p>
     *
     * @param nombre Nombre visible del usuario.
     * @return Perfil público con su lista.
     */
    @GetMapping("/perfil/{nombre}")
    public PerfilPublicoDTO perfilPublico(@PathVariable String nombre) {
        Usuario usuario = usuarioService.obtenerPorNombre(nombre);
        if (usuario == null) {
            throw new RecursoNoEncontradoException("No existe ningun usuario llamado " + nombre);
        }
        return new PerfilPublicoDTO(publico(usuario), listaService.obtener(usuario.getMiId()));
    }

    /**
     * Resuelve varios usuarios en una sola llamada ({@code ?ids=1,2,3}).
     *
     * <p>Lo usa la ficha de un juego para pintar el autor de cada reseña sin
     * lanzar una petición por usuario distinto.</p>
     *
     * @param ids Ids internos separados por comas.
     * @return Datos públicos de los usuarios encontrados.
     */
    @GetMapping("/lote")
    public ResponseEntity<List<UsuarioPublicoDTO>> lote(
            @RequestParam(name = "ids", required = false) String ids) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic())
                .body(usuarioService.obtenerPublicosPorIds(parsearIds(ids)));
    }

    /**
     * Convierte la lista de ids de la query string en enteros, ignorando los
     * valores no numéricos en lugar de devolver un 400.
     *
     * @param ids Texto {@code "1,2,3"} (puede ser {@code null}).
     * @return Lista de ids válidos.
     */
    private static List<Integer> parsearIds(String ids) {
        if (ids == null || ids.isBlank()) {
            return List.of();
        }
        return Arrays.stream(ids.split(","))
                .map(String::trim)
                .filter(valor -> !valor.isEmpty())
                .map(valor -> {
                    try {
                        return Integer.parseInt(valor);
                    } catch (NumberFormatException ex) {
                        return null;
                    }
                })
                .filter(Objects::nonNull)
                .toList();
    }

    /**
     * Elimina la cuenta del usuario autenticado y sus entradas de lista.
     *
     * <p>Antes solo un administrador podia borrar usuarios
     * ({@code DELETE /api/usuarios/{miId}}). Este endpoint permite al dueño
     * borrar su propia cuenta sin conocer su id interno.</p>
     *
     * @param auth Autenticacion de la peticion.
     * @return 204 si se borro la cuenta.
     */
    @DeleteMapping("/me")
    public ResponseEntity<Void> borrarMiCuenta(Authentication auth) {
        int miId = resolverMiIdAutenticado(auth);
        usuarioService.borrarCuenta(miId);
        return ResponseEntity.noContent().build();
    }

    /**
     * Actualiza el nombre y el enlace del avatar del usuario autenticado.
     *
     * <p>El avatar se guarda como URL externa; el recorte visual lo hace el
     * frontend. Si cambia el nombre se emite un JWT nuevo porque el nombre es
     * el subject del token.</p>
     *
     * @param request Nuevo nombre y enlace de imagen.
     * @param auth    Autenticación de la petición.
     * @return Perfil actualizado y token renovado.
     */
    @PutMapping("/me")
    public PerfilActualizadoDTO actualizarMiCuenta(@Valid @RequestBody ActualizarPerfilRequest request,
                                                   Authentication auth) {
        int miId = resolverMiIdAutenticado(auth);
        Usuario actualizado = usuarioService.actualizarPerfil(miId, request.nombre(), request.urlImagen());
        String rol = actualizado.getRol() != null ? actualizado.getRol().name() : Rol.usuarioNormal.name();
        UsuarioAutenticado principal = new UsuarioAutenticado(
                actualizado.getNombre(),
                "",
                List.of(new SimpleGrantedAuthority("ROLE_" + rol)),
                actualizado.getMiId());
        String jwt = jwtUtil.generateToken(principal);
        return new PerfilActualizadoDTO(jwt, rol, publico(actualizado));
    }

    /**
     * Cambia la contraseña del usuario autenticado.
     *
     * @param request Contraseña actual y nueva.
     * @param auth    Autenticación de la petición.
     * @return 204 si se actualizó.
     */
    @PutMapping("/me/password")
    public ResponseEntity<Void> cambiarMiContrasenia(@Valid @RequestBody CambiarContraseniaRequest request,
                                                     Authentication auth) {
        usuarioService.cambiarContrasenia(
                resolverMiIdAutenticado(auth),
                request.contraseniaActual(),
                request.contraseniaNueva());
        return ResponseEntity.noContent().build();
    }

    /**
     * Obtiene el id interno del usuario autenticado sin decodificar el JWT en
     * el cliente ni repetir el mismo código en cada endpoint propio.
     *
     * @param auth Autenticación de la petición.
     * @return Id interno del usuario.
     */
    private int resolverMiIdAutenticado(Authentication auth) {
        if (auth != null && auth.getPrincipal() instanceof UsuarioAutenticado autenticado) {
            return autenticado.getMiId();
        }
        if (auth != null && auth.isAuthenticated()
                && !(auth instanceof AnonymousAuthenticationToken) && auth.getName() != null) {
            var usuario = usuarioService.obtenerPorNombre(auth.getName());
            if (usuario == null) {
                throw new RecursoNoEncontradoException("No existe el usuario autenticado");
            }
            return usuario.getMiId();
        }
        throw new AccessDeniedException("No hay usuario autenticado");
    }

    private static UsuarioPublicoDTO publico(Usuario usuario) {
        return new UsuarioPublicoDTO(usuario.getMiId(), usuario.getNombre(), usuario.getUrlImagen());
    }

    /**
     * Metodo para eliminar un usuario de la base de datos
     * @param miId  Id interno del usuario que se quiere borrar
     */
    @DeleteMapping("/{miId}")
    @PreAuthorize("hasRole('administrador')")
    public void borrarUsuarioPorMiId(@PathVariable int miId) {
        usuarioService.borrarPorMiId(miId);
    }

    /**
     * Metodo para guardar un usuario en la base de datos
     *
     * <p>El alta es publica (registro), pero modificar una cuenta existente
     * (cuerpo con {@code id}) exige token y solo lo puede hacer su dueño o un
     * administrador.</p>
     *
     * @param usuario   Objeto usuario a guardar
     * @param auth      Autenticacion de la peticion (vacia en el registro)
     * @return          Objeto guardado
     */
    @PostMapping
    public Usuario guardar(@Valid @RequestBody Usuario usuario, Authentication auth) {
        if (usuario.getId() != null) {
            boolean autenticadoReal = auth != null && auth.isAuthenticated()
                    && !(auth instanceof AnonymousAuthenticationToken);
            if (!autenticadoReal) {
                throw new AccessDeniedException("Debes iniciar sesion para modificar una cuenta");
            }
            Usuario existente = usuarioService.obtenerPorId(usuario.getId());
            if (existente == null) {
                throw new RecursoNoEncontradoException("No existe ningun usuario con ese id");
            }
            boolean esAdmin = auth.getAuthorities().stream()
                    .anyMatch(autoridad -> "ROLE_administrador".equals(autoridad.getAuthority()));
            boolean esPropia = auth.getPrincipal() instanceof UsuarioAutenticado autenticado
                    && autenticado.getMiId() == existente.getMiId();
            if (!esAdmin && !esPropia) {
                throw new AccessDeniedException("No puedes modificar la cuenta de otro usuario");
            }
        }
        return usuarioService.guardar(usuario);
    }

}
