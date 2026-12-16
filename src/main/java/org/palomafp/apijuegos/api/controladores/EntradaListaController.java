package org.palomafp.apijuegos.api.controladores;

import org.palomafp.apijuegos.api.excepciones.RecursoNoEncontradoException;
import org.palomafp.apijuegos.api.modelo.EntradaLista;
import org.palomafp.apijuegos.api.modelo.dto.ListaCompleta;
import org.palomafp.apijuegos.api.security.Autorizacion;
import org.palomafp.apijuegos.api.services.EntradaListaService;
import org.palomafp.apijuegos.api.services.ListaService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

/**
 * Controlador de la clase EntradaLista que interactua con la clase entradaListaService para
 * guardar eliminar y consultar datos
 * @author Andrés López
 */
@RestController
@RequestMapping("/api/lista")
public class EntradaListaController {

    private final EntradaListaService entradaListaService; // Servicio de la clase entradalista
    private final Autorizacion autorizacion;
    private final ListaService listaService;

    /**
     * Inyección por constructor: las dependencias quedan {@code final}.
     *
     * @param entradaListaService Servicio de entradas de lista.
     * @param autorizacion        Reglas de propiedad para las expresiones SpEL.
     * @param listaService        Composición de "Mi lista" en una sola respuesta.
     */
    public EntradaListaController(EntradaListaService entradaListaService, Autorizacion autorizacion,
                                  ListaService listaService) {
        this.entradaListaService = entradaListaService;
        this.autorizacion = autorizacion;
        this.listaService = listaService;
    }

    /**
     * Metodo que devuelve todas las entradas asociadas a un usuario
     *
     * <p>Solo el propio usuario puede ver su lista; un administrador puede ver cualquiera.
     * Esta comprobacion se hace con {@code @PreAuthorize} porque la decisión depende solo
     * del id de la ruta.</p>
     *
     * @param id    Id del usuario del que queremos las entradas de lista
     * @return      Lista que contiene todas las entradas de un usuario
     */
    @GetMapping("/{miId}")
    @PreAuthorize("@autorizacion.puedeOperarSobreUsuario(#id, authentication)")
    public List<EntradaLista> findByIdUsuario(@PathVariable("miId") int id) {
        return entradaListaService.findByIdUsuario(id);
    }

    /**
     * Contenido completo de "Mi lista" en una sola petición.
     *
     * <p>Devuelve las entradas, los juegos y sus desarrolladoras. Antes el
     * frontend hacía tres peticiones encadenadas porque cada lote dependía de
     * los ids del anterior.</p>
     *
     * @param id Id del usuario dueño de la lista.
     * @return Entradas, resúmenes de juegos y desarrolladoras.
     */
    @GetMapping("/{miId}/ficha")
    @PreAuthorize("@autorizacion.puedeOperarSobreUsuario(#id, authentication)")
    public ListaCompleta ficha(@PathVariable("miId") int id) {
        return listaService.obtener(id);
    }

    /**
     * Metodo que devuelve todas las entradas asociadas a un videojuego
     * @param idJuego Id del videojuego del que queremos las entradas
     * @return      Lista que contiene todas las entradas de ese videojuego
     */
    @GetMapping("/juego/{idJuego}")
    public ResponseEntity<List<EntradaLista>> findByIdVideojuego(@PathVariable("idJuego") long idJuego) {
        // Reseñas de un juego: la misma respuesta para todos los visitantes de
        // la ficha. Caché corta para absorber recargas sin servir datos viejos
        // durante mucho tiempo.
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(1)).cachePublic())
                .body(entradaListaService.findByIdVideojuego(idJuego));
    }

    /**
     * Metodo que devuelve una entradaLista basado en su id interno
     *
     * <p>La pertenencia de la entrada solo se puede comprobar tras leerla de la base de
     * datos, por eso aquí se resuelve de forma explicita en lugar de en la anotación.</p>
     *
     * @param id    Id de la entrada
     * @param auth  Usuario autenticado que hace la petición
     * @return      Entrada asociada a ese id
     */
    @GetMapping("/id/{id}")
    public EntradaLista findById(@PathVariable("id") long id, Authentication auth) {
        var entrada = entradaListaService.findById(id);
        if (entrada == null) {
            throw new RecursoNoEncontradoException("No existe ninguna entrada con el id " + id);
        }
        if (!autorizacion.puedeEditarEntrada(entrada, auth)) {
            throw new AccessDeniedException("Esa entrada no pertenece a tu lista");
        }
        return entrada;
    }

    /**
     * Metodo que elimina una entrada de la lista basado en el id interno
     *
     * <p>Solo se puede borrar una entrada propia. Antes se comprobaba el id interno
     * sin más, por lo que cualquier usuario autenticado podia vaciar la lista ajena.</p>
     *
     * @param id    Id de la entrada
     * @param auth  Usuario autenticado que hace la petición
     */
    @DeleteMapping("/{miId}")
    public void borrarEntrada(@PathVariable("miId") int id, Authentication auth) {
        var entrada = entradaListaService.findById(id);
        if (entrada == null) {
            throw new RecursoNoEncontradoException("No existe ninguna entrada con el id " + id);
        }
        if (!autorizacion.puedeEditarEntrada(entrada, auth)) {
            throw new AccessDeniedException("Esa entrada no pertenece a tu lista");
        }
        entradaListaService.borrarEntrada(id);
    }

    /**
     * Metodo para guardar una nueva entrada en la lista
     *
     * <p>El id de usuario del cuerpo debe ser el del propio usuario, para que nadie
     * pueda escribir reseñas en la lista de otro. Se valida con {@code @PreAuthorize}
     * porque la decisión depende solo del cuerpo de la petición.</p>
     *
     * @param entradaLista  Nuevo objeto entradaLista
     * @return              Objeto guardado
     */
    @PostMapping
    @PreAuthorize("@autorizacion.puedeOperarSobreUsuario(#entradaLista.idUsuario, authentication)")
    public EntradaLista guardar(@Valid @RequestBody EntradaLista entradaLista) {
        return entradaListaService.guardar(entradaLista);
    }

}
