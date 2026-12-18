package org.palomafp.apijuegos.api.services;

import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.Usuario;
import org.palomafp.apijuegos.api.modelo.dto.ListaCompartibleDTO;
import org.palomafp.apijuegos.api.modelo.dto.ResumenVideojuego;
import org.palomafp.apijuegos.api.modelo.dto.UsuarioPublicoDTO;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Prepara el índice de listas públicas que comparte el frontend.
 *
 * <p>Lo usa el prerender de rutas para crear HTML con Open Graph para cada
 * {@code /lista/:nombre}. Resuelve todas las entradas y portadas en lote para
 * no lanzar una consulta por usuario.</p>
 */
@Service
public class CompartirService {

    private final UsuarioService usuarioService;
    private final EntradaListaService entradaListaService;
    private final VideojuegoService videojuegoService;

    /**
     * Inyección por constructor.
     *
     * @param usuarioService      Servicio de usuarios.
     * @param entradaListaService Servicio de entradas de lista.
     * @param videojuegoService   Servicio de videojuegos.
     */
    public CompartirService(UsuarioService usuarioService,
                            EntradaListaService entradaListaService,
                            VideojuegoService videojuegoService) {
        this.usuarioService = usuarioService;
        this.entradaListaService = entradaListaService;
        this.videojuegoService = videojuegoService;
    }

    /**
     * Devuelve los metadatos públicos de las listas de todos los usuarios.
     *
     * @return Listas compartibles ordenadas por nombre de usuario.
     */
    public List<ListaCompartibleDTO> obtenerListas() {
        List<Usuario> usuarios = Optional.ofNullable(usuarioService.obtenerTodos())
                .orElseGet(List::of)
                .stream()
                .filter(usuario -> usuario != null
                        && usuario.getNombre() != null
                        && !usuario.getNombre().isBlank())
                .toList();

        List<EntradaLista> entradas = Optional.ofNullable(entradaListaService.obtenerTodas())
                .orElseGet(List::of);

        Map<Integer, List<EntradaLista>> entradasPorUsuario = new HashMap<>();
        for (EntradaLista entrada : entradas) {
            if (entrada == null) {
                continue;
            }
            entradasPorUsuario
                    .computeIfAbsent(entrada.getIdUsuario(), clave -> new ArrayList<>())
                    .add(entrada);
        }

        List<Long> idsJuegos = entradas.stream()
                .filter(Objects::nonNull)
                .map(EntradaLista::getIdVideojuego)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        Map<Long, ResumenVideojuego> juegos = new HashMap<>();
        if (!idsJuegos.isEmpty()) {
            for (ResumenVideojuego juego : Optional.ofNullable(videojuegoService.resumenPorIds(idsJuegos))
                    .orElseGet(List::of)) {
                if (juego != null && juego.miId() != null) {
                    juegos.put(juego.miId(), juego);
                }
            }
        }

        List<ListaCompartibleDTO> resultado = new ArrayList<>();
        for (Usuario usuario : usuarios) {
            List<EntradaLista> propias = entradasPorUsuario.getOrDefault(usuario.getMiId(), List.of());
            int total = propias.size();
            int horas = propias.stream()
                    .mapToInt(EntradaLista::getHorasJugadas)
                    .sum();
            String portada = propias.stream()
                    .map(entrada -> juegos.get(entrada.getIdVideojuego()))
                    .filter(Objects::nonNull)
                    .map(ResumenVideojuego::urlImagen)
                    .filter(CompartirService::esUrlHttp)
                    .findFirst()
                    .orElse(null);
            resultado.add(new ListaCompartibleDTO(
                    new UsuarioPublicoDTO(usuario.getMiId(), usuario.getNombre(), usuario.getUrlImagen()),
                    total,
                    horas,
                    portada));
        }

        resultado.sort(Comparator.comparing(
                lista -> lista.usuario().nombre(),
                String.CASE_INSENSITIVE_ORDER));
        return resultado;
    }

    private static boolean esUrlHttp(String url) {
        if (url == null) {
            return false;
        }
        String limpia = url.trim().toLowerCase(Locale.ROOT);
        return limpia.startsWith("http://") || limpia.startsWith("https://");
    }
}
