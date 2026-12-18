import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { GameImage } from '../components/GameImage';
import { apiFetch, mensajeError } from '../services/api';
import { precargarRuta } from '../services/prefetchRutas';
import type { Videojuego } from '../types/api';
import '../styles/insertar.css';
import '../styles/admin.css';

const precargarInsertar = () => precargarRuta('insertar');
const precargarAdminJuego = () => precargarRuta('adminJuego');

/**
 * Panel de administración: listado con buscador de todos los juegos del
 * catálogo. Cada tarjeta enlaza al formulario de edición de su ficha.
 * La ruta está protegida por ProtectedRoute requireAdmin y la API exige
 * además rol administrador en cada escritura.
 */
export function AdminPage() {
  const [juegos, setJuegos] = useState<Videojuego[]>([]);
  const [texto, setTexto] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);

    apiFetch('/videojuegos', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await mensajeError(response, 'No se pudo cargar el catálogo.'));
        }
        const data = (await response.json()) as Videojuego[];
        if (!activo) return;
        const ordenados = (Array.isArray(data) ? data : [])
          .slice()
          .sort((a, b) => Number(a.miId ?? 0) - Number(b.miId ?? 0));
        setJuegos(ordenados);
        setCargando(false);
      })
      .catch((err) => {
        console.error('Error cargando el catálogo de administración:', err);
        if (!activo) return;
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'No se pudo cargar el catálogo de juegos.',
        );
        setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [recarga]);

  const filtrados = useMemo(() => {
    const consulta = texto.trim().toLowerCase();
    if (!consulta) return juegos;
    return juegos.filter(
      (juego) =>
        (juego.nombre ?? '').toLowerCase().includes(consulta) ||
        String(juego.miId).includes(consulta),
    );
  }, [juegos, texto]);

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar />

      <main id="contenido-principal" className="app-main app-main--block">
        <div className="insertar-section admin-section">
          <div className="admin-toolbar">
            <div>
              <h1 className="section-title">Administración de juegos</h1>
              <p className="admin-subtitle">
                Busca un juego y edita su ficha: nombre, portada, sinopsis, nota media, estudio y
                etiquetas.
              </p>
            </div>
            <Link
              to="/insertar"
              className="admin-secondary-button"
              onPointerEnter={precargarInsertar}
              onFocus={precargarInsertar}
            >
              Añadir juego nuevo
            </Link>
          </div>

          <div className="form-group admin-search">
            <label htmlFor="admin-game-search">Buscar juego</label>
            <input
              id="admin-game-search"
              type="search"
              autoComplete="off"
              placeholder="Título o id interno..."
              value={texto}
              onChange={(event) => setTexto(event.target.value)}
            />
          </div>

          <p className="admin-count" role="status" aria-live="polite">
            {cargando
              ? 'Cargando catálogo...'
              : `${filtrados.length} ${filtrados.length === 1 ? 'juego' : 'juegos'}`}
          </p>

          {error && (
            <div className="admin-error-box" role="alert">
              <p>{error}</p>
              <button
                type="button"
                className="admin-secondary-button"
                onClick={() => setRecarga((n) => n + 1)}
              >
                Reintentar
              </button>
            </div>
          )}

          {!cargando && !error && filtrados.length === 0 && (
            <p className="admin-empty">
              No hay juegos que coincidan con &quot;{texto.trim()}&quot;.
            </p>
          )}

          {!cargando && !error && filtrados.length > 0 && (
            <div className="admin-games-grid">
              {filtrados.map((juego) => (
                <Link
                  key={juego.miId}
                  to={`/admin/juego/${juego.miId}`}
                  className="admin-game-card"
                  onPointerEnter={precargarAdminJuego}
                  onFocus={precargarAdminJuego}
                >
                  <div className="admin-game-thumb">
                    <GameImage
                      url={juego.urlImagen}
                      alt={juego.nombre}
                      width={120}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="admin-game-info">
                    <h2>{juego.nombre}</h2>
                    <span className="admin-game-meta">
                      ID {juego.miId} · ★ {Number(juego.notaMedia ?? 0).toFixed(1)}
                    </span>
                    <span className="admin-game-action">Editar ficha</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
