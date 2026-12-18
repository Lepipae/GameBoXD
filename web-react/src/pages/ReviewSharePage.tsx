import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { GameImage } from '../components/GameImage';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Navbar } from '../components/Navbar';
import { ShareButton } from '../components/ShareButton';
import { UserAvatar } from '../components/UserAvatar';
import {
  ResenaNoEncontradaError,
  cargarResenaPublica,
} from '../services/compartir';
import { USUARIO_ANONIMO } from '../services/ficha';
import { precargarRuta } from '../services/prefetchRutas';
import { formatearFecha } from '../utils/fecha';
import { urlResena } from '../utils/compartir';
import type { ResenaPublicaDTO } from '../types/api';
import '../styles/lista.css';
import '../styles/perfil.css';
import '../styles/compartir.css';

const ETIQUETA_ESTADO: Record<string, string> = {
  noEmpezado: 'No Empezado',
  empezado: 'En Progreso',
  terminado: 'Terminado',
};

const precargarDetalle = () => precargarRuta('detalle');
const precargarPerfil = () => precargarRuta('perfil');

export function ReviewSharePage() {
  const { id } = useParams<{ id: string }>();
  const [resena, setResena] = useState<ResenaPublicaDTO | null>(null);
  const [cargando, setCargando] = useState(true);
  const [noEncontrada, setNoEncontrada] = useState(false);
  const [error, setError] = useState('');
  const [reintento, setReintento] = useState(0);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setNoEncontrada(false);
    setError('');
    setResena(null);

    if (!id) {
      setCargando(false);
      setNoEncontrada(true);
      return undefined;
    }

    cargarResenaPublica(id)
      .then((datos) => {
        if (!activo) return;
        setResena(datos);
        setCargando(false);
      })
      .catch((err) => {
        if (!activo) return;
        console.error('Error al cargar la reseña pública:', err);
        setCargando(false);
        if (err instanceof ResenaNoEncontradaError) {
          setNoEncontrada(true);
        } else {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'No se pudo cargar la reseña. Inténtalo de nuevo.',
          );
        }
      });

    return () => {
      activo = false;
    };
  }, [id, reintento]);

  useEffect(() => {
    if (!resena) return;
    document.title = `${resena.juego.nombre} — reseña de ${resena.autor.nombre} | GameBoXD`;
  }, [resena]);

  const fechaPublicacion = resena?.entrada.creadoEn
    ? formatearFecha(resena.entrada.creadoEn.slice(0, 10))
    : '';

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar />

      <main id="contenido-principal" className="app-main app-main--block">
        <div className="list-view review-page">
          {cargando && <LoadingSpinner variant="list" />}

          {!cargando && noEncontrada && (
            <div id="resena-no-encontrada" className="empty-list-message" role="alert">
              <h1>Reseña no encontrada</h1>
              <p>No existe ninguna reseña pública con ese enlace.</p>
              <Link to="/" className="browse-link-button">
                Volver al inicio
              </Link>
            </div>
          )}

          {!cargando && error && !noEncontrada && (
            <div id="resena-error" className="empty-list-message" role="alert">
              <h1>No se pudo cargar la reseña</h1>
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

          {!cargando && resena && (
            <article className="review-detail-card" aria-labelledby="resena-titulo">
              <div className="review-detail-header">
                <Link
                  to={`/juego/${resena.juego.miId}`}
                  className="review-detail-cover"
                  aria-label={`Ver ficha de ${resena.juego.nombre}`}
                  onPointerEnter={precargarDetalle}
                  onFocus={precargarDetalle}
                >
                  <GameImage
                    url={resena.juego.urlImagen}
                    alt={resena.juego.nombre}
                    width={300}
                    loading="eager"
                    decoding="async"
                  />
                </Link>

                <div className="review-detail-meta">
                  <p className="profile-eyebrow">Reseña de la comunidad</p>
                  <h1 id="resena-titulo">{resena.juego.nombre}</h1>

                  <div className="review-detail-author">
                    <UserAvatar
                      url={resena.autor.urlImagen}
                      nombre={resena.autor.nombre}
                      size="sm"
                    />
                    {resena.autor.nombre && resena.autor.nombre !== USUARIO_ANONIMO ? (
                      <span>
                        Reseña de{' '}
                        <Link
                          to={`/usuario/${encodeURIComponent(resena.autor.nombre)}`}
                          onPointerEnter={precargarPerfil}
                          onFocus={precargarPerfil}
                        >
                          {resena.autor.nombre}
                        </Link>
                      </span>
                    ) : (
                      <span>{resena.autor.nombre || USUARIO_ANONIMO}</span>
                    )}
                  </div>

                  <div className="review-detail-stats">
                    <span className="review-detail-rating">
                      ★ {Number(resena.entrada.nota ?? 0).toFixed(1)}/10
                    </span>
                    <span className="review-detail-stat">
                      {resena.entrada.estado
                        ? ETIQUETA_ESTADO[resena.entrada.estado] ?? resena.entrada.estado
                        : 'Sin estado'}
                    </span>
                    <span className="review-detail-stat">
                      {Number(resena.entrada.horasJugadas ?? 0)} h jugadas
                    </span>
                    {resena.desarrolladora && (
                      <span className="review-detail-stat">{resena.desarrolladora.nombre}</span>
                    )}
                  </div>

                  {fechaPublicacion && (
                    <p className="review-detail-date">Publicada el {fechaPublicacion}</p>
                  )}

                  <Link
                    to={`/juego/${resena.juego.miId}`}
                    className="browse-link-button review-detail-game-link"
                    onPointerEnter={precargarDetalle}
                    onFocus={precargarDetalle}
                  >
                    Ver ficha del juego
                  </Link>
                </div>
              </div>

              <blockquote className="review-detail-quote">
                «{resena.entrada.resenya?.trim()}»
              </blockquote>

              <div className="review-detail-actions">
                <Link
                  to={`/juego/${resena.juego.miId}`}
                  className="review-detail-back"
                  onPointerEnter={precargarDetalle}
                  onFocus={precargarDetalle}
                >
                  Volver a la ficha
                </Link>
                <ShareButton
                  id="btn-compartir-resena"
                  className="review-share-button"
                  url={urlResena(resena.entrada.miId)}
                  title={`${resena.juego.nombre} — reseña de ${resena.autor.nombre} | GameBoXD`}
                  text={`${resena.autor.nombre} puntuó ${resena.juego.nombre} con ${Number(resena.entrada.nota ?? 0).toFixed(1)}/10 en GameBoXD`}
                  label="Compartir reseña"
                  ariaLabel={`Compartir reseña de ${resena.juego.nombre}`}
                />
              </div>
            </article>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
