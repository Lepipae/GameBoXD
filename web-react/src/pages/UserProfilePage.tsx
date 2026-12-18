import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { GameImage } from '../components/GameImage';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Navbar } from '../components/Navbar';
import { ShareButton } from '../components/ShareButton';
import { UserAvatar } from '../components/UserAvatar';
import { useAuth } from '../context/AuthContext';
import { PerfilNoEncontradoError, cargarPerfilPublico } from '../services/perfil';
import { precargarRuta } from '../services/prefetchRutas';
import { rutaResena, urlLista } from '../utils/compartir';
import { filtrarYOrdenarRegistros, type OrdenColeccion, type RegistroColeccion } from '../utils/collection';
import type {
  EntradaLista,
  Estado,
  PerfilPublicoDTO,
  ResumenDesarrolladora,
  ResumenVideojuego,
} from '../types/api';
import '../styles/lista.css';
import '../styles/perfil.css';

const precargarDetalle = () => precargarRuta('detalle');
const precargarCuenta = () => precargarRuta('cuenta');
const precargarResena = () => precargarRuta('resena');

const ETIQUETA_ESTADO: Record<Estado, string> = {
  noEmpezado: 'No Empezado',
  empezado: 'En Progreso',
  terminado: 'Terminado',
};

interface RegistroPerfil extends RegistroColeccion {
  miId: number;
  nombre: string;
  desarrolladora?: string;
  horasJugadas?: number | string;
  entrada: EntradaLista;
  juego: ResumenVideojuego;
}

export function UserProfilePage() {
  const { nombre: parametroNombre } = useParams<{ nombre: string }>();
  const { pathname } = useLocation();
  const modoLista = pathname.startsWith('/lista/');
  const nombre = parametroNombre ?? '';
  const { isAuthenticated, user: usuarioSesion } = useAuth();

  const [perfil, setPerfil] = useState<PerfilPublicoDTO | null>(null);
  const [cargando, setCargando] = useState(true);
  const [noEncontrado, setNoEncontrado] = useState(false);
  const [error, setError] = useState('');
  const [reintento, setReintento] = useState(0);
  const [texto, setTexto] = useState('');
  const [orden, setOrden] = useState<OrdenColeccion>('recientes');

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setNoEncontrado(false);
    setError('');
    setPerfil(null);

    if (!nombre) {
      setCargando(false);
      setNoEncontrado(true);
      return undefined;
    }

    cargarPerfilPublico(nombre)
      .then((datos) => {
        if (!activo) return;
        setPerfil(datos);
        setCargando(false);
      })
      .catch((err) => {
        if (!activo) return;
        console.error('Error al cargar el perfil público:', err);
        setCargando(false);
        if (err instanceof PerfilNoEncontradoError) {
          setNoEncontrado(true);
        } else {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'No se pudo cargar el perfil. Inténtalo de nuevo.',
          );
        }
      });

    return () => {
      activo = false;
    };
  }, [nombre, reintento]);

  const registros = useMemo<RegistroPerfil[]>(() => {
    const lista = perfil?.lista;
    if (!lista) return [];
    const juegosMap = new Map<number, ResumenVideojuego>(
      (lista.juegos ?? []).filter(Boolean).map((juego) => [juego.miId, juego]),
    );
    const devsMap = new Map<number, ResumenDesarrolladora>(
      (lista.desarrolladoras ?? []).filter(Boolean).map((dev) => [dev.miId, dev]),
    );

    const resultado: RegistroPerfil[] = [];
    for (const entrada of lista.entradas ?? []) {
      const juego =
        juegosMap.get(entrada.idVideojuego) ?? juegosMap.get(Number(entrada.idVideojuego));
      if (!juego) continue;
      const desarrolladora =
        juego.idDesarrolladora && devsMap.has(juego.idDesarrolladora)
          ? devsMap.get(juego.idDesarrolladora)!.nombre
          : 'Estudio Desconocido';
      resultado.push({
        miId: entrada.miId,
        nombre: juego.nombre,
        desarrolladora,
        horasJugadas: entrada.horasJugadas,
        entrada,
        juego,
      });
    }
    return resultado;
  }, [perfil]);

  const resumen = useMemo(() => {
    const entradas = perfil?.lista.entradas ?? [];
    let horas = 0;
    let sumaNotas = 0;
    let conNota = 0;
    let terminados = 0;
    let empezados = 0;
    let pendientes = 0;
    let resenyas = 0;
    for (const entrada of entradas) {
      const horasEntrada = Number(entrada.horasJugadas);
      if (Number.isFinite(horasEntrada) && horasEntrada > 0) horas += horasEntrada;
      const nota = Number(entrada.nota);
      if (Number.isFinite(nota) && nota > 0) {
        sumaNotas += nota;
        conNota += 1;
      }
      if (entrada.estado === 'terminado') terminados += 1;
      else if (entrada.estado === 'empezado') empezados += 1;
      else pendientes += 1;
      if (entrada.resenya && entrada.resenya.trim() !== '') resenyas += 1;
    }
    return {
      total: entradas.length,
      horas,
      notaMedia: conNota > 0 ? sumaNotas / conNota : null,
      terminados,
      empezados,
      pendientes,
      resenyas,
    };
  }, [perfil]);

  const visibles = useMemo(
    () => filtrarYOrdenarRegistros(registros, { texto, orden }),
    [registros, texto, orden],
  );

  const total = registros.length;
  const hayConsulta = texto.trim().length > 0;
  const sinResultados = total > 0 && visibles.length === 0;

  const limpiarBusqueda = () => {
    setTexto('');
    document.getElementById('perfil-search-input')?.focus();
  };

  const esPropio = Boolean(
    isAuthenticated &&
      usuarioSesion &&
      perfil &&
      (usuarioSesion.miId === perfil.usuario.miId || usuarioSesion.nombre === perfil.usuario.nombre),
  );

  useEffect(() => {
    if (!perfil) return;
    document.title = `${modoLista ? 'Lista' : 'Perfil'} de ${perfil.usuario.nombre} | GameBoXD`;
  }, [perfil, modoLista]);

  const stats = perfil
    ? [
        { etiqueta: 'Juegos', valor: String(resumen.total) },
        { etiqueta: 'Horas jugadas', valor: `${resumen.horas} h` },
        {
          etiqueta: 'Nota media',
          valor: resumen.notaMedia != null ? `${resumen.notaMedia.toFixed(1)}/10` : '—',
        },
        { etiqueta: 'Terminados', valor: String(resumen.terminados) },
        { etiqueta: 'En progreso', valor: String(resumen.empezados) },
        { etiqueta: 'Pendientes', valor: String(resumen.pendientes) },
        { etiqueta: 'Reseñas', valor: String(resumen.resenyas) },
      ]
    : [];

  const infoTexto =
    total === 0
      ? ''
      : hayConsulta
        ? `${visibles.length} de ${total} ${total === 1 ? 'juego' : 'juegos'}`
        : `${total} ${total === 1 ? 'juego' : 'juegos'} en la colección`;

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar />

      <main id="contenido-principal" className="app-main app-main--block">
        <div className="list-view perfil-view">
          {cargando && <LoadingSpinner variant="list" />}

          {!cargando && noEncontrado && (
            <div id="perfil-no-encontrado" className="empty-list-message" role="alert">
              <h1>Usuario no encontrado</h1>
              <p>No existe ningún usuario llamado «{nombre}».</p>
              <Link to="/busqueda" className="browse-link-button">
                Explorar videojuegos
              </Link>
            </div>
          )}

          {!cargando && error && !noEncontrado && (
            <div id="perfil-error" className="empty-list-message" role="alert">
              <h1>No se pudo cargar el perfil</h1>
              <p>{error}</p>
              <button
                type="button"
                className="browse-link-button"
                onClick={() => setReintento((valor) => valor + 1)}
              >
                Reintentar
              </button>
            </div>
          )}

          {!cargando && perfil && (
            <>
              <section className="user-profile-header perfil-header" aria-labelledby="perfil-nombre">
                <div className="profile-left">
                  <div className="profile-avatar-container">
                    <UserAvatar
                      id="perfil-avatar"
                      url={perfil.usuario.urlImagen}
                      nombre={perfil.usuario.nombre}
                      size="lg"
                    />
                  </div>
                  <div className="profile-info">
                    <p className="profile-eyebrow">{modoLista ? 'Lista pública' : 'Perfil público'}</p>
                    <h1 id="perfil-nombre" className="perfil-nombre">
                      {perfil.usuario.nombre}
                    </h1>
                    <p>
                      {modoLista
                        ? 'Colección pública de videojuegos.'
                        : 'Colección, progreso y reseñas de videojuegos.'}
                    </p>
                  </div>
                </div>
                <div className="perfil-acciones">
                  <ShareButton
                    id="btn-compartir-lista"
                    className="profile-action-link"
                    url={urlLista(perfil.usuario.nombre)}
                    title={`Lista de ${perfil.usuario.nombre} en GameBoXD`}
                    text={`Descubre la lista de ${perfil.usuario.nombre} (${resumen.total} ${resumen.total === 1 ? 'juego' : 'juegos'}) en GameBoXD`}
                    label="Compartir lista"
                    ariaLabel={`Compartir lista de ${perfil.usuario.nombre}`}
                  />
                  {esPropio && (
                    <Link
                      to="/cuenta"
                      className="profile-action-link"
                      onPointerEnter={precargarCuenta}
                      onFocus={precargarCuenta}
                    >
                      Ajustes de cuenta
                    </Link>
                  )}
                </div>
              </section>

              <section className="perfil-stats" aria-label="Estadísticas del perfil">
                {stats.map((stat) => (
                  <div className="perfil-stat" key={stat.etiqueta}>
                    <span className="perfil-stat__label">{stat.etiqueta}</span>
                    <span className="perfil-stat__value">{stat.valor}</span>
                  </div>
                ))}
              </section>

              <section className="perfil-collection" aria-labelledby="perfil-coleccion-titulo">
                <div className="perfil-section-header">
                  <h2 id="perfil-coleccion-titulo" className="section-title">
                    Colección
                  </h2>
                </div>

                {total > 0 && (
                  <div id="perfil-collection-controls" className="collection-controls">
                    <div className="collection-field">
                      <label htmlFor="perfil-search-input">Buscar en la colección</label>
                      <div className="collection-search-box">
                        <input
                          type="search"
                          id="perfil-search-input"
                          className="collection-search-input"
                          placeholder="Título o estudio..."
                          autoComplete="off"
                          spellCheck={false}
                          value={texto}
                          onChange={(event) => setTexto(event.target.value)}
                        />
                        <button
                          type="button"
                          className={`collection-clear-button${!hayConsulta ? ' hidden' : ''}`}
                          aria-label="Limpiar la búsqueda"
                          onClick={limpiarBusqueda}
                        >
                          &times;
                        </button>
                      </div>
                    </div>

                    <div className="collection-field collection-field-sort">
                      <label htmlFor="perfil-sort-select">Ordenar por</label>
                      <select
                        id="perfil-sort-select"
                        className="collection-sort-select"
                        value={orden}
                        onChange={(event) => setOrden(event.target.value as OrdenColeccion)}
                      >
                        <option value="recientes">Predeterminado</option>
                        <option value="nombre-asc">Nombre (A-Z)</option>
                        <option value="nombre-desc">Nombre (Z-A)</option>
                        <option value="horas-desc">Más horas jugadas</option>
                        <option value="horas-asc">Menos horas jugadas</option>
                      </select>
                    </div>
                  </div>
                )}

                <p
                  id="perfil-results-info"
                  className="collection-results-info"
                  role="status"
                  aria-live="polite"
                >
                  {infoTexto}
                </p>

                {total === 0 && (
                  <div id="perfil-lista-vacia" className="empty-list-message">
                    <h3>Sin juegos en la colección</h3>
                    <p>{perfil.usuario.nombre} todavía no ha añadido ningún videojuego.</p>
                  </div>
                )}

                {sinResultados && (
                  <div className="no-results-message">
                    <h3>Sin resultados</h3>
                    <p>
                      Ningún juego coincide con <strong>&quot;{texto.trim()}&quot;</strong>.
                    </p>
                    <button type="button" className="btn-secondary" onClick={limpiarBusqueda}>
                      Limpiar búsqueda
                    </button>
                  </div>
                )}

                <div id="perfil-game-grid" className={`game-grid${sinResultados ? ' hidden' : ''}`}>
                  {visibles.map(({ entrada, juego, desarrolladora }) => (
                    <article
                      className="game-list-card perfil-game-card"
                      id={`perfil-entry-${entrada.miId}`}
                      key={entrada.miId}
                    >
                      <Link
                        to={`/juego/${juego.miId}`}
                        className="game-card-img-container perfil-card-cover"
                        aria-label={`Ver ficha de ${juego.nombre}`}
                        onPointerEnter={precargarDetalle}
                        onFocus={precargarDetalle}
                      >
                        <GameImage
                          url={juego.urlImagen}
                          alt={juego.nombre}
                          width={300}
                          loading="lazy"
                          decoding="async"
                        />
                      </Link>
                      <div className="game-card-content">
                        <div className="game-card-header">
                          <div className="game-title-area">
                            <h3>
                              <Link
                                to={`/juego/${juego.miId}`}
                                className="perfil-game-link"
                                onPointerEnter={precargarDetalle}
                                onFocus={precargarDetalle}
                              >
                                {juego.nombre}
                              </Link>
                            </h3>
                            <span className="game-developer">
                              {desarrolladora || 'Estudio Desconocido'}
                            </span>
                          </div>
                          <span className={`status-badge status-${entrada.estado}`}>
                            {ETIQUETA_ESTADO[entrada.estado] ?? entrada.estado}
                          </span>
                        </div>

                        <div className="user-log-stats">
                          <div className="stat-item">
                            <span className="stat-label">Nota</span>
                            <span className="stat-value score">
                              ★ {Number(entrada.nota ?? 0).toFixed(1)}/10
                            </span>
                          </div>
                          <div className="stat-item">
                            <span className="stat-label">Horas de juego</span>
                            <span className="stat-value">{String(entrada.horasJugadas ?? 0)} h</span>
                          </div>
                        </div>

                        {entrada.resenya && entrada.resenya.trim() !== '' && (
                          <div className="game-review-box">
                            <span className="stat-label">Reseña</span>
                            <p className="review-text">&quot;{entrada.resenya}&quot;</p>
                            <Link
                              to={rutaResena(entrada.miId)}
                              className="review-permalink"
                              onPointerEnter={precargarResena}
                              onFocus={precargarResena}
                            >
                              Ver reseña
                            </Link>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
