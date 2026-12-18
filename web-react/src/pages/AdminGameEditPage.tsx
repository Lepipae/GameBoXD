import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { GameImage } from '../components/GameImage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch, mensajeError } from '../services/api';
import { precargarRuta } from '../services/prefetchRutas';
import { formatearFecha } from '../utils/fecha';
import type { ResumenDesarrolladora, Videojuego } from '../types/api';
import '../styles/insertar.css';
import '../styles/admin.css';

const precargarAdmin = () => precargarRuta('admin');
const precargarDetalle = () => precargarRuta('detalle');

/**
 * Edición de la ficha de un juego. Solo accesible para administradores:
 * ProtectedRoute bloquea la ruta y el backend exige rol administrador en
 * PUT /api/videojuegos/{miId}.
 */
export function AdminGameEditPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const { showToast } = useToast();

  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [juego, setJuego] = useState<Videojuego | null>(null);
  const [desarrolladoras, setDesarrolladoras] = useState<ResumenDesarrolladora[]>([]);

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [urlImagen, setUrlImagen] = useState('');
  const [notaMedia, setNotaMedia] = useState('0');
  const [idDesarrolladora, setIdDesarrolladora] = useState('');
  const [fechaSalida, setFechaSalida] = useState('');
  const [tags, setTags] = useState('');

  useEffect(() => {
    if (!id) {
      setCargando(false);
      setErrorCarga('No se ha especificado ningún juego.');
      return;
    }

    let activo = true;
    setCargando(true);
    setErrorCarga(null);

    (async () => {
      try {
        const [resJuego, resDevs] = await Promise.all([
          apiFetch(`/videojuegos/${encodeURIComponent(id)}`, { cache: 'no-store' }),
          apiFetch('/desarrolladoras/opciones'),
        ]);
        if (!resJuego.ok) {
          throw new Error(await mensajeError(resJuego, 'No se pudo cargar la ficha del juego.'));
        }
        const datos = (await resJuego.json()) as Videojuego;
        const opciones = resDevs.ok ? ((await resDevs.json()) as ResumenDesarrolladora[]) : [];
        if (!activo) return;

        setJuego(datos);
        setDesarrolladoras(Array.isArray(opciones) ? opciones : []);
        setNombre(datos.nombre ?? '');
        setDescripcion(datos.descripcion ?? '');
        setUrlImagen(datos.urlImagen ?? '');
        setNotaMedia(String(datos.notaMedia ?? 0));
        setIdDesarrolladora(String(datos.idDesarrolladora ?? ''));
        setFechaSalida(datos.fechaSalida ?? '');
        setTags((datos.tags ?? []).join(', '));
        setCargando(false);
      } catch (error) {
        if (!activo) return;
        console.error('Error cargando la ficha para administración:', error);
        setErrorCarga(
          error instanceof Error && error.message
            ? error.message
            : 'No se pudo cargar la ficha del juego.',
        );
        setCargando(false);
      }
    })();

    return () => {
      activo = false;
    };
  }, [id]);

  const previewTags = useMemo(
    () =>
      Array.from(
        new Set(
          tags
            .split(',')
            .map((tag) => tag.trim())
            .filter((tag) => tag.length > 0),
        ),
      ),
    [tags],
  );

  const desarrolladoraNombre = useMemo(
    () =>
      desarrolladoras.find((dev) => String(dev.miId) === idDesarrolladora)?.nombre ??
      'Desarrolladora',
    [desarrolladoras, idDesarrolladora],
  );

  const notaPreview = parseFloat(notaMedia.replace(',', '.'));
  const fechaPreview = fechaSalida.trim();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorForm(null);

    if (!id || !token) {
      setErrorForm('No hay una sesión de administrador válida.');
      return;
    }

    const nombreLimpio = nombre.trim();
    const descripcionLimpia = descripcion.trim();
    const urlLimpia = urlImagen.trim();
    const fechaLimpia = fechaSalida.trim();
    const nota = parseFloat(String(notaMedia).replace(',', '.'));
    const idDev = parseInt(idDesarrolladora, 10);

    if (!nombreLimpio) {
      setErrorForm('El nombre es obligatorio.');
      return;
    }
    if (!Number.isFinite(nota) || nota < 0 || nota > 10) {
      setErrorForm('La nota media debe estar entre 0 y 10.');
      return;
    }
    if (!idDesarrolladora || Number.isNaN(idDev)) {
      setErrorForm('Selecciona una desarrolladora.');
      return;
    }
    if (urlLimpia && !/^https?:\/\/\S+$/i.test(urlLimpia)) {
      setErrorForm('La URL de la portada debe empezar por http:// o https://.');
      return;
    }
    if (fechaLimpia && !/^\d{4}-\d{2}-\d{2}$/.test(fechaLimpia)) {
      setErrorForm('La fecha de salida debe tener el formato AAAA-MM-DD.');
      return;
    }

    setGuardando(true);
    try {
      const response = await apiFetch(`/videojuegos/${encodeURIComponent(id)}`, {
        method: 'PUT',
        token,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombreLimpio,
          descripcion: descripcionLimpia,
          urlImagen: urlLimpia || null,
          notaMedia: nota,
          idDesarrolladora: idDev,
          fechaSalida: fechaLimpia || null,
          tags: previewTags,
        }),
      });

      if (response.status === 403) {
        throw new Error('No tienes permisos de administrador para modificar esta ficha.');
      }
      if (!response.ok) {
        throw new Error(await mensajeError(response, 'No se pudo guardar la ficha del juego.'));
      }

      const actualizado = (await response.json()) as Videojuego;
      setJuego(actualizado);
      setNombre(actualizado.nombre ?? nombreLimpio);
      setDescripcion(actualizado.descripcion ?? descripcionLimpia);
      setUrlImagen(actualizado.urlImagen ?? '');
      setNotaMedia(String(actualizado.notaMedia ?? nota));
      setIdDesarrolladora(String(actualizado.idDesarrolladora ?? idDev));
      setFechaSalida(actualizado.fechaSalida ?? '');
      setTags((actualizado.tags ?? previewTags).join(', '));
      showToast('Ficha del juego actualizada correctamente.', 'success');
    } catch (error) {
      console.error('Error guardando la ficha del juego:', error);
      const mensaje =
        error instanceof Error && error.message
          ? error.message
          : 'No se pudo guardar la ficha del juego.';
      setErrorForm(mensaje);
      showToast(mensaje, 'error');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar />

      <main id="contenido-principal" className="app-main app-main--block">
        <div className="insertar-section admin-section">
          <div className="admin-edit-header">
            <h1 className="section-title">
              Editar ficha{juego?.nombre ? `: ${juego.nombre}` : ''}
            </h1>
            <div className="admin-edit-links">
              <Link
                to="/admin"
                className="admin-secondary-button"
                onPointerEnter={precargarAdmin}
                onFocus={precargarAdmin}
              >
                Volver al panel
              </Link>
              {juego && (
                <Link
                  to={`/juego/${juego.miId}`}
                  className="admin-secondary-button"
                  onPointerEnter={precargarDetalle}
                  onFocus={precargarDetalle}
                >
                  Ver ficha pública
                </Link>
              )}
            </div>
          </div>

          {cargando && (
            <p className="admin-state" role="status">
              Cargando ficha del juego...
            </p>
          )}

          {!cargando && errorCarga && (
            <div className="admin-error-box" role="alert">
              <p>{errorCarga}</p>
              <Link
                to="/admin"
                className="admin-secondary-button"
                onPointerEnter={precargarAdmin}
                onFocus={precargarAdmin}
              >
                Volver al panel
              </Link>
            </div>
          )}

          {!cargando && !errorCarga && juego && (
            <div className="admin-edit-layout">
              <section
                className="insertar-card admin-form-card"
                aria-label="Formulario de edición de la ficha"
              >
                <form id="admin-edit-game-form" noValidate onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="admin-game-nombre">Nombre del videojuego *</label>
                    <input
                      id="admin-game-nombre"
                      type="text"
                      required
                      maxLength={100}
                      value={nombre}
                      onChange={(event) => setNombre(event.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="admin-game-descripcion">Sinopsis / Descripción</label>
                    <textarea
                      id="admin-game-descripcion"
                      maxLength={5000}
                      placeholder="Describe el videojuego..."
                      value={descripcion}
                      onChange={(event) => setDescripcion(event.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="admin-game-urlImagen">URL de la portada</label>
                    <input
                      id="admin-game-urlImagen"
                      type="url"
                      placeholder="https://..."
                      value={urlImagen}
                      onChange={(event) => setUrlImagen(event.target.value)}
                    />
                  </div>

                  <div className="form-row">
                    <div className="form-group half-width">
                      <label htmlFor="admin-game-notaMedia">Nota media *</label>
                      <input
                        id="admin-game-notaMedia"
                        type="number"
                        required
                        min="0"
                        max="10"
                        step="0.1"
                        value={notaMedia}
                        onChange={(event) => setNotaMedia(event.target.value)}
                      />
                    </div>
                    <div className="form-group half-width">
                      <label htmlFor="admin-game-desarrolladora">Desarrolladora *</label>
                      <select
                        id="admin-game-desarrolladora"
                        required
                        value={idDesarrolladora}
                        onChange={(event) => setIdDesarrolladora(event.target.value)}
                      >
                        <option value="" disabled>
                          Selecciona desarrolladora...
                        </option>
                        {desarrolladoras.map((dev) => (
                          <option key={dev.miId} value={String(dev.miId)}>
                            {dev.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="admin-game-fechaSalida">Fecha de salida</label>
                    <input
                      id="admin-game-fechaSalida"
                      type="date"
                      value={fechaSalida}
                      onChange={(event) => setFechaSalida(event.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="admin-game-tags">
                      Categorías / Tags (separados por comas)
                    </label>
                    <input
                      id="admin-game-tags"
                      type="text"
                      placeholder="Ej. RPG, Acción, Aventura"
                      value={tags}
                      onChange={(event) => setTags(event.target.value)}
                    />
                  </div>

                  {errorForm && (
                    <p id="admin-edit-error" className="admin-form-error" role="alert">
                      {errorForm}
                    </p>
                  )}

                  <div className="admin-form-actions">
                    <button type="submit" className="submit-button" disabled={guardando}>
                      {guardando ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                    <Link
                      to="/admin"
                      className="admin-secondary-button"
                      onPointerEnter={precargarAdmin}
                      onFocus={precargarAdmin}
                    >
                      Cancelar
                    </Link>
                  </div>
                </form>
              </section>

              <aside
                className="insertar-card admin-preview-card"
                aria-label="Vista previa de la ficha"
              >
                <h2>Vista previa</h2>
                <div className="admin-preview-cover">
                  <GameImage
                    url={urlImagen.trim() || null}
                    alt={nombre.trim() || 'Portada del juego'}
                    width={400}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <h3>{nombre.trim() || 'Título del juego'}</h3>
                <p className="admin-preview-description">
                  {descripcion.trim() || 'Sin sinopsis.'}
                </p>
                <div className="admin-preview-meta">
                  <span className="admin-preview-score">
                    ★ {Number.isFinite(notaPreview) ? notaPreview.toFixed(1) : '0.0'}
                  </span>
                  <span>{desarrolladoraNombre}</span>
                </div>
                {fechaPreview && (
                  <p className="admin-preview-date">Fecha de salida: {formatearFecha(fechaPreview)}</p>
                )}
                {previewTags.length > 0 && (
                  <div className="admin-preview-tags">
                    {previewTags.map((tag) => (
                      <span key={tag} className="admin-preview-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
