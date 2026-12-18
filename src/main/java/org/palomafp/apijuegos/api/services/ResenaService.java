package org.palomafp.apijuegos.api.services;

import org.palomafp.apijuegos.api.modelo.Desarrolladora;
import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.Videojuego;
import org.palomafp.apijuegos.api.modelo.dto.ResenaPublicaDTO;
import org.palomafp.apijuegos.api.modelo.dto.ResumenDesarrolladora;
import org.palomafp.apijuegos.api.modelo.dto.ResumenVideojuego;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Resuelve reseñas públicas individuales y el listado de reseñas con texto.
 *
 * <p>La página de un juego ya incluía las reseñas, pero no existía una URL
 * propia para una reseña concreta. Este servicio compone los datos públicos
 * necesarios (entrada, juego, estudio y autor) con consultas en lote para el
 * listado que usa el prerender.</p>
 */
@Service
public class ResenaService {

    /** Nombre que se muestra si el autor ya no existe en la base de datos. */
    public static final String USUARIO_ANONIMO = "Usuario Anónimo";

    private final EntradaListaService entradaListaService;
    private final VideojuegoService videojuegoService;
    private final DesarrolladoraService desarrolladoraService;
    private final UsuarioService usuarioService;

    /**
     * Inyección por constructor.
     *
     * @param entradaListaService   Servicio de entradas de lista.
     * @param videojuegoService     Servicio de videojuegos.
     * @param desarrolladoraService Servicio de desarrolladoras.
     * @param usuarioService        Servicio de usuarios.
     */
    public ResenaService(EntradaListaService entradaListaService,
                         VideojuegoService videojuegoService,
                         DesarrolladoraService desarrolladoraService,
                         UsuarioService usuarioService) {
        this.entradaListaService = entradaListaService;
        this.videojuegoService = videojuegoService;
        this.desarrolladoraService = desarrolladoraService;
        this.usuarioService = usuarioService;
    }

    /**
     * Devuelve una reseña pública por su id interno de entrada.
     *
     * @param miId Id interno de la entrada de lista.
     * @return Reseña pública o {@code null} si no existe, no tiene texto o el
     *         juego ya no existe.
     */
    public ResenaPublicaDTO obtener(long miId) {
        EntradaLista entrada = entradaListaService.findById(miId);
        if (!tieneResenya(entrada)) {
            return null;
        }

        Videojuego juego = videojuegoService.obtenerPorId(entrada.getIdVideojuego());
        if (juego == null) {
            return null;
        }

        ResumenDesarrolladora desarrolladora = null;
        if (juego.getIdDesarrolladora() > 0) {
            Desarrolladora dev = desarrolladoraService.obtenerPorId(juego.getIdDesarrolladora());
            if (dev != null) {
                desarrolladora = new ResumenDesarrolladora(dev.getMiId(), dev.getNombre());
            }
        }

        Usuario usuario = usuarioService.obtenerPorMiId(entrada.getIdUsuario());
        UsuarioPublicoDTO autor = usuario != null
                ? new UsuarioPublicoDTO(usuario.getMiId(), usuario.getNombre(), usuario.getUrlImagen())
                : new UsuarioPublicoDTO(entrada.getIdUsuario(), USUARIO_ANONIMO, null);

        return new ResenaPublicaDTO(entrada, ResumenVideojuego.de(juego), desarrolladora, autor);
    }

    /**
     * Devuelve todas las reseñas con texto de la base de datos.
     *
     * <p>Resuelve juegos, estudios y autores en lote para no hacer una consulta
     * por reseña. Se ordenan de más reciente a más antigua por id interno.</p>
     *
     * @return Lista de reseñas públicas; vacía si no hay ninguna.
     */
    public List<ResenaPublicaDTO> obtenerTodas() {
        List<EntradaLista> entradas = Optional.ofNullable(entradaListaService.obtenerTodas())
                .orElseGet(List::of)
                .stream()
                .filter(ResenaService::tieneResenya)
                .toList();
        if (entradas.isEmpty()) {
            return List.of();
        }

        List<Long> idsJuegos = entradas.stream()
                .map(EntradaLista::getIdVideojuego)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        Map<Long, ResumenVideojuego> juegos = new HashMap<>();
        for (ResumenVideojuego juego : Optional.ofNullable(videojuegoService.resumenPorIds(idsJuegos))
                .orElseGet(List::of)) {
            if (juego != null && juego.miId() != null) {
                juegos.put(juego.miId(), juego);
            }
        }

        List<Integer> idsDesarrolladoras = juegos.values().stream()
                .map(ResumenVideojuego::idDesarrolladora)
                .filter(id -> id != null && id > 0)
                .distinct()
                .toList();
        Map<Integer, ResumenDesarrolladora> desarrolladoras = new HashMap<>();
        if (!idsDesarrolladoras.isEmpty()) {
            for (ResumenDesarrolladora dev : Optional.ofNullable(
                            desarrolladoraService.obtenerResumenesPorIds(idsDesarrolladoras))
                    .orElseGet(List::of)) {
                if (dev != null) {
                    desarrolladoras.put(dev.miId(), dev);
                }
            }
        }

        List<Integer> idsAutores = entradas.stream()
                .map(EntradaLista::getIdUsuario)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        Map<Integer, UsuarioPublicoDTO> autores = new HashMap<>();
        for (UsuarioPublicoDTO autor : Optional.ofNullable(usuarioService.obtenerPublicosPorIds(idsAutores))
                .orElseGet(List::of)) {
            if (autor != null) {
                autores.put(autor.miId(), autor);
            }
        }

        List<ResenaPublicaDTO> resultado = new ArrayList<>();
        for (EntradaLista entrada : entradas) {
            ResumenVideojuego juego = juegos.get(entrada.getIdVideojuego());
            if (juego == null) {
                continue;
            }
            ResumenDesarrolladora desarrolladora = juego.idDesarrolladora() > 0
                    ? desarrolladoras.get(juego.idDesarrolladora())
                    : null;
            UsuarioPublicoDTO autor = autores.getOrDefault(
                    entrada.getIdUsuario(),
                    new UsuarioPublicoDTO(entrada.getIdUsuario(), USUARIO_ANONIMO, null));
            resultado.add(new ResenaPublicaDTO(entrada, juego, desarrolladora, autor));
        }

        resultado.sort(Comparator.comparingLong(
                (ResenaPublicaDTO resena) -> resena.entrada().getMiId()).reversed());
        return resultado;
    }

    private static boolean tieneResenya(EntradaLista entrada) {
        return entrada != null
                && entrada.getResenya() != null
                && !entrada.getResenya().isBlank();
    }
}
