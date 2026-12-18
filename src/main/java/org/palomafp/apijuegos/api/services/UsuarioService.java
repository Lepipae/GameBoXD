package org.palomafp.apijuegos.api.services;

import org.palomafp.apijuegos.api.excepciones.RecursoDuplicadoException;
import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.palomafp.apijuegos.api.modelo.enums.Rol;
import org.palomafp.apijuegos.api.repositories.UsuarioRepo;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Servicio que gestiona la logica de negocio de Usuario
 * @author Andrés López
 */
@Service
public class UsuarioService {

    /** Patron de los hashes BCrypt ($2a$, $2b$ o $2y$); sirve para no cifrar dos veces. */
    private static final Pattern HASH_BCRYPT = Pattern.compile("^\\$2[aby]\\$\\d{2}\\$");

    private final UsuarioRepo usuarioRepo;
    // Inyectamos el PasswordEncoder (definido en SecurityConfig) para poder encriptar contraseñas
    private final PasswordEncoder passwordEncoder;
    private final EntradaListaService entradaListaService;

    /**
     * Inyección por constructor: las tres dependencias quedan {@code final}.
     *
     * @param usuarioRepo       Repositorio de usuarios.
     * @param passwordEncoder   Codificador de contraseñas (BCrypt).
     * @param entradaListaService Servicio de entradas de lista, para la cascada de borrado.
     */
    public UsuarioService(UsuarioRepo usuarioRepo,
                          PasswordEncoder passwordEncoder,
                          EntradaListaService entradaListaService) {
        this.usuarioRepo = usuarioRepo;
        this.passwordEncoder = passwordEncoder;
        this.entradaListaService = entradaListaService;
    }

    /**
     * Obtiene todos los usuarios almacenados en la base de datos
     * @return Lista de todos los usuarios
     */
    public List<Usuario> obtenerTodos() {
        return usuarioRepo.findAll();
    }

    /**
     * Obtiene un usuario a partir de su id interno
     * @param id Id interno del usuario
     * @return Usuario encontrado o null
     */
    public Usuario obtenerPorMiId(int id) {
        return usuarioRepo.findByMiId(id);
    }

    /**
     * Obtiene un usuario a partir de su id de MongoDB
     * @param id Id de MongoDB del usuario
     * @return Usuario encontrado o null
     */
    public Usuario obtenerPorId(String id) {
        return usuarioRepo.findById(id).orElse(null);
    }

    /**
     * Obtiene un usuario a partir de su nombre
     * @param nombre Nombre del usuario a buscar
     * @return Usuario encontrado o null
     */
    public Usuario obtenerPorNombre(String nombre) {
        return usuarioRepo.findByNombre(nombre);
    }

    /**
     * Devuelve los datos públicos de varios usuarios en una sola consulta.
     *
     * <p>La ficha de un juego pinta el autor de cada reseña; con este lote la
     * página hace una petición en lugar de una por autor distinto.</p>
     *
     * @param ids Ids internos pedidos (se ignoran los {@code null} y los repetidos).
     * @return Usuarios encontrados; los ids inexistentes no aparecen.
     */
    public List<UsuarioPublicoDTO> obtenerPublicosPorIds(List<Integer> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }

        List<Integer> unicos = ids.stream()
                .filter(java.util.Objects::nonNull)
                .distinct()
                .limit(200)
                .toList();

        if (unicos.isEmpty()) {
            return List.of();
        }

        return usuarioRepo.findByMiIdIn(unicos).stream()
                .map(usuario -> new UsuarioPublicoDTO(
                        usuario.getMiId(), usuario.getNombre(), usuario.getUrlImagen()))
                .toList();
    }

    /**
     * Guarda un usuario en la base de datos verificando que el nombre no exista
     * @param usuario Usuario a guardar
     * @return Usuario guardado
     * @throws RecursoDuplicadoException si el usuario ya existe
     */
    public Usuario guardar(Usuario usuario) {
        // Encriptamos la contraseña del usuario antes de proceder a guardarlo.
        // Verificamos que exista y que no esté ya encriptada (BCrypt $2a$, $2b$ o $2y$).
        if (usuario.getContrasenia() != null
                && !HASH_BCRYPT.matcher(usuario.getContrasenia()).find()) {
            usuario.setContrasenia(passwordEncoder.encode(usuario.getContrasenia()));
        }

        if (usuario.getId() == null) {
            Usuario ultimo = usuarioRepo.encontrarUltimoId();
            usuario.setMiId(ultimo != null ? ultimo.getMiId() + 1 : 1);
            // F-02: evita escalada de privilegios en el registro: los usuarios nuevos
            // siempre son usuarioNormal, independientemente del rol enviado por el cliente.
            usuario.setRol(Rol.usuarioNormal);
        } else {
            // En una actualizacion el cliente no puede cambiar el rol ni el id
            // interno: se conservan los del usuario guardado. Antes un POST con
            // un id existente y rol=administrador escalaba privilegios.
            Usuario existente = usuarioRepo.findById(usuario.getId()).orElse(null);
            if (existente != null) {
                usuario.setRol(existente.getRol());
                usuario.setMiId(existente.getMiId());
            }
        }

        // Antes esto estaba repartido en dos ramas (nuevo / actualización) y repetía
        // la búsqueda por nombre. La diferencia real entre ambas es que al actualizar
        // no se considera duplicado el propio usuario: por eso la condición mira si
        // el registro encontrado es el mismo que se está guardando.
        Usuario previo = usuarioRepo.findByNombre(usuario.getNombre());
        boolean esOtro = previo != null
                && (usuario.getId() == null || !previo.getId().equals(usuario.getId()));
        if (esOtro) {
            throw new RecursoDuplicadoException("Ya existe un usuario con ese nombre");
        }

        return usuarioRepo.save(usuario);
    }

    /**
     * Actualiza el nombre y el avatar (enlace externo) del usuario indicado.
     *
     * <p>El nombre debe seguir siendo único y el enlace de imagen debe ser
     * http(s); el validador del modelo se encarga de rechazar cualquier otro
     * valor. La contraseña no se modifica.</p>
     *
     * @param miId      Id interno del usuario autenticado.
     * @param nombre    Nuevo nombre visible.
     * @param urlImagen Enlace de la imagen, o null/vacío para quitarla.
     * @return Usuario guardado.
     * @throws RecursoNoEncontradoException si el usuario no existe.
     * @throws RecursoDuplicadoException    si otro usuario ya usa ese nombre.
     */
    public Usuario actualizarPerfil(int miId, String nombre, String urlImagen) {
        Usuario usuario = usuarioRepo.findByMiId(miId);
        if (usuario == null) {
            throw new RecursoNoEncontradoException("No existe ningun usuario con el id " + miId);
        }

        String nombreLimpio = nombre == null ? "" : nombre.trim();
        if (nombreLimpio.isEmpty()) {
            throw new IllegalArgumentException("El nombre es obligatorio");
        }
        if (nombreLimpio.length() > 50) {
            throw new IllegalArgumentException("El nombre no puede superar los 50 caracteres");
        }

        Usuario previo = usuarioRepo.findByNombre(nombreLimpio);
        if (previo != null && previo.getMiId() != miId) {
            throw new RecursoDuplicadoException("Ya existe un usuario con ese nombre");
        }

        usuario.setNombre(nombreLimpio);
        usuario.setUrlImagen(urlImagen);
        return usuarioRepo.save(usuario);
    }

    /**
     * Cambia la contraseña comprobando antes la contraseña actual.
     *
     * @param miId               Id interno del usuario autenticado.
     * @param contraseniaActual  Contraseña actual en texto plano.
     * @param contraseniaNueva   Contraseña nueva en texto plano (mínimo 8).
     * @throws RecursoNoEncontradoException si el usuario no existe.
     * @throws IllegalArgumentException     si la contraseña actual no coincide o la nueva no es válida.
     */
    public void cambiarContrasenia(int miId, String contraseniaActual, String contraseniaNueva) {
        Usuario usuario = usuarioRepo.findByMiId(miId);
        if (usuario == null) {
            throw new RecursoNoEncontradoException("No existe ningun usuario con el id " + miId);
        }
        if (usuario.getContrasenia() == null
                || contraseniaActual == null
                || !passwordEncoder.matches(contraseniaActual, usuario.getContrasenia())) {
            throw new IllegalArgumentException("La contraseña actual no es correcta");
        }
        if (contraseniaNueva == null || contraseniaNueva.length() < 8) {
            throw new IllegalArgumentException("La contraseña nueva debe tener al menos 8 caracteres");
        }

        usuario.setContrasenia(passwordEncoder.encode(contraseniaNueva));
        usuarioRepo.save(usuario);
    }

    /**
     * Borra un usuario a partir de su id interno
     * @param id Id interno del usuario
     */
    public void borrarPorMiId(int id) {
        entradaListaService.borrarPorUsuario(id);
        usuarioRepo.deleteByMiId(id);
    }

    /**
     * Elimina la cuenta del usuario autenticado y todas sus entradas de lista.
     *
     * @param id Id interno del usuario.
     * @throws RecursoNoEncontradoException si el usuario no existe.
     */
    public void borrarCuenta(int id) {
        if (usuarioRepo.findByMiId(id) == null) {
            throw new RecursoNoEncontradoException("No existe ningun usuario con el id " + id);
        }
        borrarPorMiId(id);
    }
}
