import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { GameImage } from '../components/GameImage';
import { ShareButton } from '../components/ShareButton';
import { UserAvatar } from '../components/UserAvatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../services/api';
import { USUARIO_ANONIMO, cargarUsuariosEnLote } from '../services/ficha';
import { marcarIdLista, obtenerIdsLista } from '../services/lista';
import { precargarRuta } from '../services/prefetchRutas';
import { saveReturnUrl } from '../services/redirect';
import { registrarVisualizacion } from '../services/visualizaciones';
import { formatearFecha } from '../utils/fecha';
import { rutaResena, urlResena } from '../utils/compartir';
import type { FichaJuego, UsuarioPublicoDTO } from '../types/api';
import '../styles/detalle.css';

type EstadoBoton = 'oculto' | 'login' | 'verificando' | 'disponible' | 'anyadiendo' | 'enLista';

const COVER_WIDTHS = [400, 600];
const precargarBusqueda = () => precargarRuta('busqueda');
const precargarAdminJuego = () => precargarRuta('adminJuego');
const precargarPerfil = () => precargarRuta('perfil');
const precargarResena = () => precargarRuta('resena');

export function GameDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, token, user, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [ficha, setFicha] = useState<FichaJuego | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nombresAutores, setNombresAutores] = useState<Record<number, string>>({});
  const [autoresPorId, setAutoresPorId] = useState<Record<number, UsuarioPublicoDTO>>({});
  const [estadoBoton, setEstadoBoton] = useState<EstadoBoton>('oculto');
  const [idUsuarioLista, setIdUsuarioLista] = useState<number | null>(null);
  const [visualizaciones, setVisualizaciones] = useState<number | null>(null);
  const cacheAutoresRef = useRef<Map<number, string>>(new Map());
  const vistasSolicitadasRef = useRef<Map<string, Promise<number | null>>>(new Map());

  // Ficha completa en UNA petición: juego + desarrolladora + reseñas + autores.
  useEffect(() => {
    if (!id) {
      setCargando(false);
      setErrorMsg('No se ha especificado ningún juego.');
      return;
    }

    let cancelado = false;
    setCargando(true);
    setErrorMsg(null);
    setFicha(null);
    setVisualizaciones(null);
    cacheAutoresRef.current = new Map();
    setNombresAutores({});
    setAutoresPorId({});

    (async () => {
      try {
        const response = await apiFetch(`/ficha/${encodeURIComponent(id)}`);
        if (!response.ok) {
          throw new Error('Error de red al intentar obtener los detalles del juego');
        }
        const data = (await response.json()) as FichaJuego;
        if (!data || !data.juego) {
          throw new Error('La ficha no contiene ningun juego');
        }
        if (cancelado) return;

        const cache = cacheAutoresRef.current;
        const autoresIniciales: Record<number, UsuarioPublicoDTO> = {};
        for (const autor of Array.isArray(data.autores) ? data.autores : []) {
          if (autor && autor.miId != null) {
            cache.set(autor.miId, autor.nombre);
            autoresIniciales[autor.miId] = autor;
          }
        }
        const mapaInicial: Record<number, string> = {};
        cache.forEach((nombre, key) => {
          mapaInicial[key] = nombre;
        });
        setNombresAutores(mapaInicial);
        setAutoresPorId(autoresIniciales);
        setVisualizaciones(
          typeof data.juego.visualizaciones === 'number' && Number.isFinite(data.juego.visualizaciones)
            ? data.juego.visualizaciones
            : 0,
        );
        setFicha(data);
        setCargando(false);

        // Compatibilidad: si la ficha no trae autores, se resuelven en un
        // único lote (nunca una petición por reseña).
        const resenyasConTexto = (Array.isArray(data.resenyas) ? data.resenyas : []).filter(
          (r) => r.resenya && r.resenya.trim() !== '',
        );
        const idsUnicos = [...new Set(resenyasConTexto.map((r) => r.idUsuario))];
        const faltan = idsUnicos.filter((idUsuario) => !cache.has(idUsuario));
        if (faltan.length > 0) {
          const perfiles = new Map<number, UsuarioPublicoDTO>();
          await cargarUsuariosEnLote(faltan, cache, perfiles);
          if (cancelado) return;
          const actualizado: Record<number, string> = {};
          cache.forEach((nombre, key) => {
            actualizado[key] = nombre;
          });
          setNombresAutores(actualizado);
          if (perfiles.size > 0) {
            setAutoresPorId((previos) => {
              const siguiente = { ...previos };
              perfiles.forEach((perfil, key) => {
                siguiente[key] = perfil;
              });
              return siguiente;
            });
          }
        }
      } catch (err) {
        if (cancelado) return;
        console.error(err);
        setCargando(false);
        setErrorMsg('Error al cargar los datos del juego.');
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [id]);

  // Registra una visualización una sola vez por visita. Guardar la promesa
  // evita duplicar el POST con el doble montaje de StrictMode en desarrollo.
  useEffect(() => {
    if (!id || !ficha) return;
    let activo = true;
    let solicitud = vistasSolicitadasRef.current.get(id);
    if (!solicitud) {
      solicitud = registrarVisualizacion(id);
      vistasSolicitadasRef.current.set(id, solicitud);
    }
    void solicitud.then((total) => {
      if (activo && total != null) {
        setVisualizaciones(total);
      }
    });
    return () => {
      activo = false;
    };
  }, [id, ficha]);

  // Sesión y botón "Añadir a mi lista" — sin descodificar nunca el JWT.
  useEffect(() => {
    if (!id) return;

    if (!isAuthenticated || !token) {
      setIdUsuarioLista(null);
      setEstadoBoton('login');
      return;
    }

    let cancelado = false;
    setEstadoBoton('verificando');

    const comprobar = async () => {
      let miIdActual = user?.miId;

      if (miIdActual == null) {
        const actualizado = await refreshProfile();
        if (cancelado) return;
        if (actualizado?.miId == null) {
          setEstadoBoton('oculto');
          return;
        }
        miIdActual = actualizado.miId;
      }

      try {
        const idsLista = await obtenerIdsLista(miIdActual, token);
        if (cancelado) return;
        const yaAnyadido = idsLista.has(parseInt(String(id), 10));
        setIdUsuarioLista(miIdActual);
        setEstadoBoton(yaAnyadido ? 'enLista' : 'disponible');
      } catch (error) {
        console.error('Error comprobando juego en lista:', error);
        if (cancelado) return;
        setIdUsuarioLista(miIdActual);
        setEstadoBoton('disponible');
      }
    };

    comprobar();

    return () => {
      cancelado = true;
    };
    // user?.miId se lee al arrancar; refreshProfile actualiza la sesión sin
    // cambiar el token, así que no debe relanzar la comprobación.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isAuthenticated, token, refreshProfile]);

  const anyadirALista = async (idUsuario: number, tok: string) => {
    if (!id) return;
    setEstadoBoton('anyadiendo');
    const nuevaEntrada = {
      horasJugadas: 0,
      nota: 0.0,
      resenya: '',
      estado: 'noEmpezado',
      idVideojuego: parseInt(id, 10),
      idUsuario,
      miId: 0,
    };

    try {
      const response = await apiFetch('/lista', {
        method: 'POST',
        token: tok,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevaEntrada),
      });
      if (response.ok) {
        marcarIdLista(idUsuario, parseInt(id, 10), true);
        setEstadoBoton('enLista');
        showToast('¡Juego añadido a tu lista con éxito!', 'success');
      } else {
        setEstadoBoton('disponible');
        showToast('Hubo un error al añadir el juego a tu lista. Quizás ya esté añadido.', 'error');
      }
    } catch (error) {
      console.error('Error adding to list:', error);
      setEstadoBoton('disponible');
      showToast('Error de conexión al añadir a la lista.', 'error');
    }
  };

  const handleAddClick = () => {
    if (estadoBoton === 'login') {
      saveReturnUrl(`/juego/${id}`);
      navigate('/login');
      return;
    }
    if (estadoBoton === 'disponible' && idUsuarioLista != null && token) {
      anyadirALista(idUsuarioLista, token);
    }
  };

  const textoBoton: Record<EstadoBoton, string> = {
    oculto: 'Añadir a mi lista',
    login: 'Inicia sesión para añadir',
    verificando: 'Verificando...',
    disponible: 'Añadir a mi lista',
    anyadiendo: 'Añadiendo...',
    enLista: '✓ En tu lista',
  };

  const juego = ficha?.juego;
  const esAdmin = user?.rol === 'administrador';
  const desarrolladora = ficha?.desarrolladora ?? null;
  const resenyas = ficha?.resenyas ?? [];
  const resenyasConTexto = resenyas.filter((r) => r.resenya && r.resenya.trim() !== '');

  const notaMedia = Number(juego?.notaMedia);
  const notaSegura = Number.isFinite(notaMedia) ? notaMedia : 0;
  const starsOutOf5 = notaSegura / 2;
  const vistasMostradas =
    visualizaciones ??
    (typeof juego?.visualizaciones === 'number' && Number.isFinite(juego.visualizaciones)
      ? juego.visualizaciones
      : 0);

  return (
    <>
      <a href="#game-detail-wrapper" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar title={juego?.nombre ?? 'GameBoXD'} />

      {cargando && (
        <div id="loading-state" className="loading-state">
          Cargando datos del juego...
        </div>
      )}

      {!cargando && errorMsg && (
        <div id="loading-state" className="loading-state">
          {errorMsg}
        </div>
      )}

      {ficha && juego && !cargando && (
        <main className="game-detail-wrapper" id="game-detail-wrapper">
          <div className="game-col-left">
            <GameImage
              id="game-cover"
              url={juego.urlImagen}
              alt="Portada del juego"
              className="game-cover"
              widths={COVER_WIDTHS}
              sizes="(max-width: 480px) 330px, 400px"
              fetchPriority="high"
              decoding="async"
            />

            <div className="game-tags" id="game-tags">
              {(juego.tags ?? []).map((tag) => (
                <Link
                  key={tag}
                  className="game-tag"
                  to={`/busqueda?tag=${encodeURIComponent(tag)}`}
                  onPointerEnter={precargarBusqueda}
                  onFocus={precargarBusqueda}
                >
                  {tag}
                </Link>
              ))}
            </div>

            <button
              id="add-to-list-btn"
              className={`add-to-list-btn${estadoBoton === 'enLista' ? ' already-in-list' : ''}`}
              type="button"
              disabled={
                estadoBoton === 'oculto' ||
                estadoBoton === 'verificando' ||
                estadoBoton === 'anyadiendo' ||
                estadoBoton === 'enLista'
              }
              style={estadoBoton === 'oculto' ? { display: 'none' } : undefined}
              onClick={handleAddClick}
            >
              {textoBoton[estadoBoton]}
            </button>

            {esAdmin && (
              <Link
                to={`/admin/juego/${juego.miId}`}
                id="link-editar-ficha"
                className="admin-edit-btn"
                onPointerEnter={precargarAdminJuego}
                onFocus={precargarAdminJuego}
              >
                Editar ficha
              </Link>
            )}
          </div>

          <div className="game-col-right">
            <div className="game-description-box">
              <p id="game-desc">{juego.descripcion}</p>
            </div>

            <div className="game-rating-box">
              <h3>Valoración media</h3>
              <div className="rating-display" id="game-rating">
                <div className="rating-number">{notaSegura.toFixed(1)}</div>
                <div className="rating-stars">
                  {[1, 2, 3, 4, 5].map((i) => {
                    const clase =
                      starsOutOf5 >= i
                        ? 'star filled'
                        : starsOutOf5 >= i - 0.5
                          ? 'star half-filled'
                          : 'star';
                    return <div key={i} className={clase}></div>;
                  })}
                </div>
              </div>
              <div className="game-meta-extra">
                {juego.fechaSalida && (
                  <span id="game-release-date">
                    Fecha de salida: <strong>{formatearFecha(juego.fechaSalida)}</strong>
                  </span>
                )}
                <span id="game-views-count">
                  Visualizaciones: <strong>{vistasMostradas.toLocaleString('es-ES')}</strong>
                </span>
              </div>
            </div>

            {desarrolladora && (
              <div className="game-dev-box" id="game-dev-box">
                <h3>Desarrolladora</h3>
                <Link
                  id="dev-link"
                  to={`/busqueda?dev=${desarrolladora.miId}&devName=${encodeURIComponent(desarrolladora.nombre)}`}
                  className="dev-link-wrapper"
                  onPointerEnter={precargarBusqueda}
                  onFocus={precargarBusqueda}
                >
                  <div className="dev-info">
                    <GameImage
                      id="dev-logo"
                      url={desarrolladora.urlImagen}
                      alt="Logo desarrolladora"
                      className="dev-logo"
                      width={200}
                      loading="lazy"
                      decoding="async"
                      hideOnUnavailable
                    />
                    <div className="dev-details">
                      <p id="dev-name" className="dev-name">
                        {desarrolladora.nombre}
                      </p>
                      <p id="dev-country" className="dev-country">
                        {desarrolladora.pais}
                      </p>
                    </div>
                  </div>
                </Link>
              </div>
            )}

            <section className="reviews-wrapper" id="reviews-wrapper">
              <h3 className="section-title" style={{ marginLeft: 0, marginBottom: 24 }}>
                Reseñas de la comunidad
              </h3>
              <div id="reviews-container" className="reviews-container">
                {resenyasConTexto.length === 0 ? (
                  <div className="no-reviews-msg">Aún no hay reseñas para este juego.</div>
                ) : (
                  resenyasConTexto.map((resenya, index) => {
                    const safeMiId =
                      typeof resenya.miId === 'number' && Number.isFinite(resenya.miId)
                        ? resenya.miId
                        : String(resenya.miId ?? '').replace(/[^0-9]/g, '');
                    const notaResenya = Number(resenya.nota);
                    const autor = autoresPorId[resenya.idUsuario];
                    const nombreAutor =
                      nombresAutores[resenya.idUsuario] ?? 'Cargando usuario...';
                    const tienePerfil =
                      Boolean(autor) ||
                      (nombreAutor !== 'Cargando usuario...' && nombreAutor !== USUARIO_ANONIMO);
                    const perfilUrl = tienePerfil
                      ? `/usuario/${encodeURIComponent(autor?.nombre ?? nombreAutor)}`
                      : null;
                    const idResena = Number(resenya.miId);
                    const tieneUrlResena = Number.isFinite(idResena) && idResena > 0;
                    return (
                      <div className="review-card" key={`${resenya.miId}-${index}`}>
                        <div className="review-rating">
                          {(Number.isFinite(notaResenya) ? notaResenya : 0).toFixed(1)}
                        </div>
                        <div className="review-content">
                          <div className="review-author">
                            {autor && (
                              <UserAvatar
                                url={autor.urlImagen}
                                nombre={autor.nombre}
                                size="sm"
                              />
                            )}
                            <div className="review-user-name" id={`review-username-${safeMiId}`}>
                              {perfilUrl ? (
                                <Link
                                  to={perfilUrl}
                                  onPointerEnter={precargarPerfil}
                                  onFocus={precargarPerfil}
                                >
                                  {nombreAutor}
                                </Link>
                              ) : (
                                nombreAutor
                              )}
                            </div>
                          </div>
                          <div className="review-text-content">
                            &quot;{String(resenya.resenya ?? '')}&quot;
                          </div>
                          {tieneUrlResena && (
                            <div className="review-actions">
                              <Link
                                to={rutaResena(idResena)}
                                className="review-permalink"
                                onPointerEnter={precargarResena}
                                onFocus={precargarResena}
                              >
                                Ver reseña
                              </Link>
                              <ShareButton
                                className="review-share-button"
                                url={urlResena(idResena)}
                                title={`Reseña de ${juego?.nombre ?? 'un juego'} por ${nombreAutor} | GameBoXD`}
                                text={`${nombreAutor} puntuó ${juego?.nombre ?? 'este juego'} con ${(Number.isFinite(notaResenya) ? notaResenya : 0).toFixed(1)}/10 en GameBoXD`}
                                label="Compartir"
                                ariaLabel={`Compartir reseña de ${nombreAutor} sobre ${juego?.nombre ?? 'este juego'}`}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </main>
      )}

      <Footer />
    </>
  );
}
