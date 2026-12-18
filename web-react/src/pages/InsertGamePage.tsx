import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch, mensajeError } from '../services/api';
import type {
  Desarrolladora,
  DesarrolladoraPayload,
  ResumenDesarrolladora,
  Videojuego,
  VideojuegoPayload,
} from '../types/api';
import '../styles/insertar.css';

export function InsertGamePage() {
  const { token } = useAuth();
  const { showToast } = useToast();

  const [desarrolladoras, setDesarrolladoras] = useState<ResumenDesarrolladora[]>([]);

  // Formulario desarrolladora
  const [devNombre, setDevNombre] = useState('');
  const [devPais, setDevPais] = useState('');
  const [devUrl, setDevUrl] = useState('');
  const [devLogoError, setDevLogoError] = useState(false);

  // Formulario videojuego
  const [gameNombre, setGameNombre] = useState('');
  const [gameDesc, setGameDesc] = useState('');
  const [gameUrl, setGameUrl] = useState('');
  const [gameNota, setGameNota] = useState('');
  const [gameDev, setGameDev] = useState('');
  const [gameFechaSalida, setGameFechaSalida] = useState('');
  const [gameTags, setGameTags] = useState('');
  const [gameImgError, setGameImgError] = useState(false);

  const desarrolladorasMap = useMemo(
    () => new Map(desarrolladoras.map((dev) => [String(dev.miId), dev.nombre])),
    [desarrolladoras],
  );

  const cargarDesarrolladoras = useCallback(async () => {
    try {
      const response = await apiFetch('/desarrolladoras/opciones');
      if (!response.ok) throw new Error('Error al cargar desarrolladoras');
      const data = (await response.json()) as ResumenDesarrolladora[];
      setDesarrolladoras(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error al cargar desarrolladoras:', error);
      showToast('No se pudieron obtener las desarrolladoras de la base de datos.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    cargarDesarrolladoras();
  }, [cargarDesarrolladoras]);

  const handleSubmitDev = async (event: FormEvent) => {
    event.preventDefault();
    const nombre = devNombre.trim();
    const pais = devPais.trim();
    const urlImagen = devUrl.trim();

    if (!nombre || !pais) {
      showToast('Por favor, completa los campos obligatorios de la desarrolladora.', 'error');
      return;
    }

    const bodyData: DesarrolladoraPayload = {
      nombre,
      pais,
      urlImagen: urlImagen || null,
    };

    try {
      const response = await apiFetch('/desarrolladoras', {
        method: 'POST',
        token,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });
      if (!response.ok) {
        throw new Error(await mensajeError(response, 'Error al guardar la desarrolladora'));
      }
      const data = (await response.json()) as Desarrolladora;
      showToast(`¡Desarrolladora "${data.nombre}" registrada correctamente!`, 'success');
      setDevNombre('');
      setDevPais('');
      setDevUrl('');
      setDevLogoError(false);
      cargarDesarrolladoras();
    } catch (error) {
      console.error('Error al registrar desarrolladora:', error);
      showToast(
        error instanceof Error && error.message
          ? error.message
          : 'Error al guardar desarrolladora en la API.',
        'error',
      );
    }
  };

  const handleSubmitGame = async (event: FormEvent) => {
    event.preventDefault();
    const nombre = gameNombre.trim();
    const descripcion = gameDesc.trim();
    const urlImagen = gameUrl.trim();
    const tagsVal = gameTags.trim();

    if (!nombre || !descripcion || !urlImagen || !gameNota || !gameDev) {
      showToast('Por favor, completa todos los campos obligatorios del videojuego.', 'error');
      return;
    }

    const notaMedia = parseFloat(gameNota);
    if (Number.isNaN(notaMedia) || notaMedia < 0 || notaMedia > 10) {
      showToast('La nota media debe ser un número entre 0 y 10.', 'error');
      return;
    }

    const idDesarrolladora = parseInt(gameDev, 10);
    const tags = tagsVal
      ? tagsVal
          .split(',')
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0)
      : [];

    const bodyData: VideojuegoPayload = {
      nombre,
      descripcion,
      urlImagen,
      notaMedia,
      idDesarrolladora,
      fechaSalida: gameFechaSalida || null,
      tags,
    };

    try {
      const response = await apiFetch('/videojuegos', {
        method: 'POST',
        token,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });
      if (!response.ok) {
        throw new Error(await mensajeError(response, 'Error al guardar el videojuego'));
      }
      const data = (await response.json()) as Videojuego;
      showToast(`¡Videojuego "${data.nombre}" registrado correctamente!`, 'success');
      setGameNombre('');
      setGameDesc('');
      setGameUrl('');
      setGameNota('');
      setGameDev('');
      setGameFechaSalida('');
      setGameTags('');
      setGameImgError(false);
    } catch (error) {
      console.error('Error al registrar videojuego:', error);
      showToast(
        error instanceof Error && error.message
          ? error.message
          : 'Error al guardar el videojuego en la API.',
        'error',
      );
    }
  };

  const previewDevNombre = devNombre.trim() || 'Nombre Desarrolladora';
  const previewDevPais = devPais.trim() || 'País de origen';
  const previewDevLogo = devUrl.trim();
  const previewDevInicial = devNombre.trim() ? devNombre.trim()[0].toUpperCase() : 'D';

  const previewGameNombre = gameNombre.trim() || 'Título del Juego';
  const previewGameDesc = gameDesc.trim() || 'Sinopsis del juego...';
  const notaPreview = parseFloat(gameNota);
  const previewGameScore = `★ ${Number.isNaN(notaPreview) ? '0.0' : notaPreview.toFixed(1)}`;
  const previewGameDev = desarrolladorasMap.get(gameDev) || 'Desarrolladora';
  const previewGameImg = gameUrl.trim();
  const previewTags = gameTags
    .trim()
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar variant="insert" />

      <main id="contenido-principal" className="app-main app-main--block">
        <div className="insertar-section">
          <h1 className="section-title">Panel de Inserción</h1>

          <div className="insertar-grid">
            <div className="insertar-card card-desarrolladora">
              <h2>Nueva Desarrolladora</h2>
              <p className="card-subtitle">
                Registra un estudio creador en el sistema para asignarle juegos.
              </p>
              <form id="form-desarrolladora" noValidate onSubmit={handleSubmitDev}>
                <div className="form-group">
                  <label htmlFor="desarrolladora-nombre">Nombre de la Desarrolladora *</label>
                  <input
                    type="text"
                    id="desarrolladora-nombre"
                    required
                    placeholder="Ej. FromSoftware, Valve, Nintendo"
                    value={devNombre}
                    onChange={(event) => setDevNombre(event.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="desarrolladora-pais">País de origen *</label>
                  <input
                    type="text"
                    id="desarrolladora-pais"
                    required
                    placeholder="Ej. Japón, EE. UU., España"
                    value={devPais}
                    onChange={(event) => setDevPais(event.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="desarrolladora-urlImagen">URL del Logo/Imagen</label>
                  <input
                    type="url"
                    id="desarrolladora-urlImagen"
                    placeholder="Ej. https://mi-logo-imagen.png"
                    value={devUrl}
                    onChange={(event) => {
                      setDevUrl(event.target.value);
                      setDevLogoError(false);
                    }}
                  />
                </div>
                <button type="submit" className="submit-button">
                  Registrar Desarrolladora
                </button>
              </form>

              <div className="live-preview-container">
                <h3>Vista Previa del Estudio</h3>
                <div className="dev-preview-card" id="dev-preview">
                  <div className="dev-logo-container">
                    {previewDevLogo && !devLogoError ? (
                      <img
                        id="preview-dev-logo"
                        src={previewDevLogo}
                        alt="Logo"
                        onError={() => setDevLogoError(true)}
                      />
                    ) : (
                      <div id="preview-dev-logo-placeholder" className="dev-logo-placeholder">
                        {previewDevInicial}
                      </div>
                    )}
                  </div>
                  <div className="dev-info">
                    <h4 id="preview-dev-nombre">{previewDevNombre}</h4>
                    <p id="preview-dev-pais">{previewDevPais}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="insertar-card card-videojuego">
              <h2>Nuevo Videojuego</h2>
              <p className="card-subtitle">
                Inserta un nuevo título en la biblioteca colectiva de GameBoXD.
              </p>
              <form id="form-videojuego" noValidate onSubmit={handleSubmitGame}>
                <div className="form-group">
                  <label htmlFor="videojuego-nombre">Nombre del Videojuego *</label>
                  <input
                    type="text"
                    id="videojuego-nombre"
                    required
                    placeholder="Ej. Elden Ring, Portal 2"
                    value={gameNombre}
                    onChange={(event) => setGameNombre(event.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="videojuego-descripcion">Sinopsis / Descripción *</label>
                  <textarea
                    id="videojuego-descripcion"
                    required
                    placeholder="Escribe una breve y emocionante reseña o sinopsis de este videojuego..."
                    value={gameDesc}
                    onChange={(event) => setGameDesc(event.target.value)}
                  ></textarea>
                </div>
                <div className="form-group">
                  <label htmlFor="videojuego-urlImagen">URL de la Portada (Imagen) *</label>
                  <input
                    type="url"
                    id="videojuego-urlImagen"
                    required
                    placeholder="Sacalas de https://www.steamgriddb.com/"
                    value={gameUrl}
                    onChange={(event) => {
                      setGameUrl(event.target.value);
                      setGameImgError(false);
                    }}
                  />
                </div>
                <div className="form-row">
                  <div className="form-group half-width">
                    <label htmlFor="videojuego-notaMedia">Nota Media *</label>
                    <input
                      type="number"
                      id="videojuego-notaMedia"
                      required
                      min="0"
                      max="10"
                      step="0.1"
                      placeholder="Ej. 9.2"
                      value={gameNota}
                      onChange={(event) => setGameNota(event.target.value)}
                    />
                  </div>
                  <div className="form-group half-width">
                    <label htmlFor="videojuego-desarrolladora">Desarrolladora *</label>
                    <select
                      id="videojuego-desarrolladora"
                      required
                      value={gameDev}
                      onChange={(event) => setGameDev(event.target.value)}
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
                  <label htmlFor="videojuego-fechaSalida">Fecha de salida</label>
                  <input
                    type="date"
                    id="videojuego-fechaSalida"
                    value={gameFechaSalida}
                    onChange={(event) => setGameFechaSalida(event.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="videojuego-tags">Categorías / Tags (separados por comas)</label>
                  <input
                    type="text"
                    id="videojuego-tags"
                    placeholder="Ej. RPG, Acción, Aventura, Indie"
                    value={gameTags}
                    onChange={(event) => setGameTags(event.target.value)}
                  />
                </div>
                <button type="submit" className="submit-button">
                  Registrar Videojuego
                </button>
              </form>

              <div className="live-preview-container">
                <h3>Vista Previa del Juego</h3>
                <div className="game-preview-card" id="game-preview">
                  <div className="game-preview-img-container">
                    {previewGameImg && !gameImgError ? (
                      <img
                        id="preview-game-img"
                        src={previewGameImg}
                        alt="Portada"
                        onError={() => setGameImgError(true)}
                      />
                    ) : (
                      <div id="preview-game-placeholder" className="game-img-placeholder">
                        PORTADA
                      </div>
                    )}
                  </div>
                  <div className="game-preview-details">
                    <h4 id="preview-game-nombre">{previewGameNombre}</h4>
                    <p className="preview-game-desc" id="preview-game-desc">
                      {previewGameDesc}
                    </p>
                    <div className="game-preview-footer">
                      <span className="preview-game-score" id="preview-game-score">
                        {previewGameScore}
                      </span>
                      <span className="preview-game-dev" id="preview-game-dev">
                        {previewGameDev}
                      </span>
                    </div>
                    <div className="preview-game-tags" id="preview-game-tags">
                      {previewTags.map((tag, index) => (
                        <span className="preview-tag-badge" key={`${tag}-${index}`}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
