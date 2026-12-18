import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { GameImage } from '../components/GameImage';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ShareButton } from '../components/ShareButton';
import { UserAvatar } from '../components/UserAvatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch, mensajeError } from '../services/api';
import { eliminarCuenta } from '../services/cuenta';
import { actualizarIdsListaDesdeEntradas, marcarIdLista } from '../services/lista';
import { precargarRuta } from '../services/prefetchRutas';
import { assetUrl } from '../utils/basePath';
import { rutaLista, urlLista } from '../utils/compartir';
import { filtrarYOrdenarRegistros, type OrdenColeccion, type RegistroColeccion } from '../utils/collection';
import type {
  EntradaLista,
  Estado,
  ListaCompleta,
  ResumenDesarrolladora,
  ResumenVideojuego,
} from '../types/api';
import '../styles/lista.css';

function formatEstado(estado: string): string {
  switch (estado) {
    case 'noEmpezado':
      return 'No Empezado';
    case 'empezado':
      return 'En Progreso';
    case 'terminado':
      return 'Terminado';
    default:
      return estado;
  }
}

// El selector importa motion: se carga solo cuando se necesita (al pasar el
// puntero o el foco por "Editar" o al abrir el modal).
const importarRubberSegment = () => import('../components/RubberSegment');
const precargarRubberSegment = () => {
  void importarRubberSegment();
};
const RubberSegment = lazy(importarRubberSegment);

const ESTADOS_JUEGO: { value: Estado; label: string }[] = [
  { value: 'noEmpezado', label: 'No Empezado' },
  { value: 'empezado', label: 'En Progreso' },
  { value: 'terminado', label: 'Terminado' },
];

const COLOR_ESTADO: Record<Estado, string> = {
  noEmpezado: '#FF5A5F',
  empezado: '#FFD700',
  terminado: '#00E676',
};
const precargarCuenta = () => precargarRuta('cuenta');
const precargarPerfil = () => precargarRuta('perfil');
const precargarDetalle = () => precargarRuta('detalle');
const compararTexto = (a: string, b: string) =>
  a.localeCompare(b, 'es', { sensitivity: 'base' });

interface RegistroEntrada extends RegistroColeccion {
  entrada: EntradaLista;
  juego: ResumenVideojuego | undefined;
}

interface EditarEntradaFormProps {
  entrada: EntradaLista;
  token: string | null;
  onCancel: () => void;
  onGuardado: (entrada: EntradaLista) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

function EditarEntradaForm({
  entrada,
  token,
  onCancel,
  onGuardado,
  showToast,
}: EditarEntradaFormProps) {
  const [estado, setEstado] = useState<Estado>(entrada.estado || 'noEmpezado');
  const [nota, setNota] = useState(() => {
    const valor = Number(entrada.nota ?? 0);
    return Number.isFinite(valor) ? valor : 0;
  });
  const [horas, setHoras] = useState(String(entrada.horasJugadas ?? 0));
  const [resenya, setResenya] = useState(entrada.resenya || '');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const entradaActualizada = {
      id: entrada.id || null,
      miId: entrada.miId,
      horasJugadas: parseInt(horas, 10) || 0,
      nota,
      resenya: resenya.trim(),
      estado,
      idVideojuego: entrada.idVideojuego,
      idUsuario: entrada.idUsuario,
    };

    try {
      const response = await apiFetch('/lista', {
        method: 'POST',
        token,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entradaActualizada),
      });
      if (!response.ok) {
        throw new Error(await mensajeError(response, 'Error al actualizar la entrada'));
      }
      showToast('¡Entrada de juego actualizada con éxito!', 'success');
      onGuardado(entrada);
    } catch (error) {
      console.error('Error al actualizar entrada:', error);
      const mensaje =
        error instanceof Error && error.message
          ? error.message
          : 'Error al guardar los cambios.';
      showToast(mensaje, 'error');
    }
  };

  return (
    <form id="edit-game-form" onSubmit={handleSubmit}>
      <div className="form-group">
        <label>Estado del videojuego</label>
        <div className="status-options">
          <Suspense fallback={<div className="status-segment-fallback" aria-hidden="true" />}>
            <RubberSegment
              items={ESTADOS_JUEGO}
              value={estado}
              onChange={(value) => setEstado(value as Estado)}
              trackColor="#16171A"
              thumbColor={COLOR_ESTADO[estado]}
              textColor="#EDEDED"
              activeTextColor="#0B0B0C"
              size="md"
              radius={8}
              inset={4}
              equalSlots
              draggable
              aria-label="Estado del videojuego"
              className="status-segment"
            />
          </Suspense>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="edit-rating-input">Mi Nota</label>
        <div className="rating-slider-container">
          <input
            type="range"
            id="edit-rating-input"
            min="0"
            max="10"
            step="0.5"
            value={nota}
            onChange={(event) => setNota(parseFloat(event.target.value))}
          />
          <span id="rating-slider-value" className="rating-badge">
            ★ {nota.toFixed(1)}/10
          </span>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="edit-hours-input">Horas Jugadas</label>
        <input
          type="number"
          id="edit-hours-input"
          min="0"
          required
          placeholder="0"
          value={horas}
          onChange={(event) => setHoras(event.target.value)}
        />
      </div>

      <div className="form-group">
        <label htmlFor="edit-review-input">Mi Reseña</label>
        <textarea
          id="edit-review-input"
          placeholder="Cuéntanos qué te ha parecido el videojuego..."
          value={resenya}
          onChange={(event) => setResenya(event.target.value)}
        />
      </div>

      <div className="modal-actions">
        <button type="button" id="btn-cancel-edit" className="btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary">
          Guardar Cambios
        </button>
      </div>
    </form>
  );
}

interface GameListCardProps {
  registro: RegistroEntrada;
  eliminando: boolean;
  onEditar: (entrada: EntradaLista) => void;
  onEliminar: (entrada: EntradaLista) => void;
}

const GameListCard = memo(function GameListCard({
  registro,
  eliminando,
  onEditar,
  onEliminar,
}: GameListCardProps) {
  const { entrada, juego } = registro;
  const estiloEliminando = eliminando
    ? { opacity: 0, transform: 'translateY(15px)', transition: 'all 0.3s ease' }
    : undefined;

  if (!juego) {
    return (
      <div
        className="game-list-card"
        id={`card-entry-${entrada.miId}`}
        style={estiloEliminando}
      >
        <div className="game-card-content">
          <div className="game-card-header">
            <div className="game-title-area">
              <h3>Videojuego No Disponible (ID: {entrada.idVideojuego})</h3>
              <span className="game-developer">
                El juego fue removido de la base de datos general.
              </span>
            </div>
          </div>
          <div className="game-card-actions">
            <button
              className="delete-entry-button"
              type="button"
              onClick={() => onEliminar(entrada)}
            >
              Limpiar Entrada Huérfana
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="game-list-card"
      id={`card-entry-${entrada.miId}`}
      style={estiloEliminando}
    >
      <div className="game-card-img-container">
        <GameImage
          url={juego.urlImagen}
          alt={juego.nombre}
          width={300}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="game-card-content">
        <div className="game-card-header">
          <div className="game-title-area">
            <h3>{juego.nombre}</h3>
            <span className="game-developer" id={`dev-name-${entrada.miId}`}>
              {registro.desarrolladora || 'Estudio Desconocido'}
            </span>
          </div>
          <span className={`status-badge status-${entrada.estado}`}>
            {formatEstado(entrada.estado)}
          </span>
        </div>

        <div className="user-log-stats">
          <div className="stat-item">
            <span className="stat-label">Mi Nota</span>
            <span className="stat-value score">
              ★ {Number(entrada.nota ?? 0).toFixed(1)}/10
            </span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Horas de Juego</span>
            <span className="stat-value">{String(entrada.horasJugadas)} h</span>
          </div>
        </div>

        {entrada.resenya && (
          <div className="game-review-box">
            <span className="stat-label">Mi Reseña</span>
            <p className="review-text">&quot;{entrada.resenya}&quot;</p>
          </div>
        )}

        <div className="game-card-actions">
          <button
            className="edit-entry-button"
            type="button"
            onClick={() => onEditar(entrada)}
            onPointerEnter={precargarRubberSegment}
            onFocus={precargarRubberSegment}
          >
            Editar
          </button>
          <button
            className="delete-entry-button"
            type="button"
            onClick={() => onEliminar(entrada)}
          >
            Eliminar de mi lista
          </button>
        </div>
      </div>
    </div>
  );
});

function PickResultadoCard({ registro }: { registro: RegistroEntrada }) {
  const juego = registro.juego;
  if (!juego) return null;
  const tags = Array.isArray(juego.tags) ? juego.tags.filter(Boolean) : [];
  return (
    <div className="pick-result" id="pick-result">
      <Link
        to={`/juego/${juego.miId}`}
        className="pick-result-cover"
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
      <div className="pick-result-info">
        <p className="pick-result-kicker">Te toca jugar a…</p>
        <h3 id="pick-result-name">{juego.nombre}</h3>
        <p className="pick-result-dev">{registro.desarrolladora || 'Estudio Desconocido'}</p>
        {tags.length > 0 && (
          <div className="pick-result-tags">
            {tags.map((tag) => (
              <span key={tag} className="pick-result-tag">
                {tag}
              </span>
            ))}
          </div>
        )}
        <Link
          to={`/juego/${juego.miId}`}
          className="browse-link-button pick-result-link"
          onPointerEnter={precargarDetalle}
          onFocus={precargarDetalle}
        >
          Ver ficha
        </Link>
      </div>
    </div>
  );
}

export function MyListPage() {
  const { user, token, logout, clearAuth } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const miId = user?.miId;

  const [cargando, setCargando] = useState(true);
  const [entradas, setEntradas] = useState<EntradaLista[]>([]);
  const [juegosMap, setJuegosMap] = useState<Map<number, ResumenVideojuego>>(new Map());
  const [devsMap, setDevsMap] = useState<Map<number, ResumenDesarrolladora>>(new Map());
  const [texto, setTexto] = useState('');
  const [orden, setOrden] = useState<OrdenColeccion>('recientes');
  const [entradaEditando, setEntradaEditando] = useState<EntradaLista | null>(null);
  const [eliminandoId, setEliminandoId] = useState<number | null>(null);
  const [borrandoCuenta, setBorrandoCuenta] = useState(false);
  const [pickAbierto, setPickAbierto] = useState(false);
  const [pickTag, setPickTag] = useState('');
  const [pickDev, setPickDev] = useState('');
  const [pickResultado, setPickResultado] = useState<RegistroEntrada | null>(null);

  const cargarMiLista = useCallback(
    async (idUsuario: number) => {
      setCargando(true);
      try {
        const response = await apiFetch(`/lista/${idUsuario}/ficha`, { token });
        if (!response.ok) {
          throw new Error('Error al conectar con la base de datos de tu lista');
        }
        const ficha = (await response.json()) as ListaCompleta;
        const listaEntradas = Array.isArray(ficha?.entradas) ? ficha.entradas : [];
        const juegos = Array.isArray(ficha?.juegos) ? ficha.juegos : [];
        const desarrolladoras = Array.isArray(ficha?.desarrolladoras) ? ficha.desarrolladoras : [];
        setJuegosMap(new Map(juegos.filter(Boolean).map((juego) => [juego.miId, juego])));
        setDevsMap(new Map(desarrolladoras.filter(Boolean).map((dev) => [dev.miId, dev])));
        actualizarIdsListaDesdeEntradas(idUsuario, listaEntradas);
        setEntradas(listaEntradas);
        setCargando(false);
      } catch (error) {
        console.error('Error al cargar colección:', error);
        setCargando(false);
        showToast('Error al conectar con la API de tu colección.', 'error');
      }
    },
    [showToast, token],
  );

  useEffect(() => {
    if (miId != null) {
      cargarMiLista(miId);
    }
  }, [miId, cargarMiLista]);

  useEffect(() => {
    if (!entradaEditando && !pickAbierto) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEntradaEditando(null);
        setPickAbierto(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entradaEditando, pickAbierto]);

  const registros = useMemo<RegistroEntrada[]>(() => {
    return entradas.map((entrada) => {
      const juego =
        juegosMap.get(entrada.idVideojuego) ?? juegosMap.get(Number(entrada.idVideojuego));
      const desarrolladora =
        juego && juego.idDesarrolladora
          ? devsMap.get(juego.idDesarrolladora)?.nombre ?? 'Estudio Desconocido'
          : 'Estudio Desconocido';
      return {
        miId: entrada.miId,
        nombre: juego?.nombre ?? '',
        desarrolladora,
        horasJugadas: entrada.horasJugadas,
        entrada,
        juego,
      };
    });
  }, [entradas, juegosMap, devsMap]);

  const visibles = useMemo(
    () => filtrarYOrdenarRegistros(registros, { texto, orden }),
    [registros, texto, orden],
  );

  const pendientes = useMemo(
    () =>
      registros.filter(
        (registro) => registro.entrada.estado === 'noEmpezado' && Boolean(registro.juego),
      ),
    [registros],
  );

  const tagsDisponibles = useMemo(() => {
    const tags = new Set<string>();
    for (const registro of pendientes) {
      for (const tag of registro.juego?.tags ?? []) {
        const limpio = String(tag).trim();
        if (limpio) tags.add(limpio);
      }
    }
    return [...tags].sort(compararTexto);
  }, [pendientes]);

  const devsDisponibles = useMemo(() => {
    const devs = new Set<string>();
    for (const registro of pendientes) {
      if (registro.desarrolladora && registro.desarrolladora !== 'Estudio Desconocido') {
        devs.add(registro.desarrolladora);
      }
    }
    return [...devs].sort(compararTexto);
  }, [pendientes]);

  const candidatosPick = useMemo(
    () =>
      pendientes.filter((registro) => {
        const coincideTag =
          !pickTag || (registro.juego?.tags ?? []).map((tag) => String(tag).trim()).includes(pickTag);
        const coincideDev = !pickDev || registro.desarrolladora === pickDev;
        return coincideTag && coincideDev;
      }),
    [pendientes, pickTag, pickDev],
  );

  const resultadoPick =
    pickResultado && candidatosPick.some((item) => item.entrada.miId === pickResultado.entrada.miId)
      ? pickResultado
      : null;

  const total = registros.length;
  const hayConsulta = texto.trim().length > 0;
  const sinResultados = total > 0 && visibles.length === 0;

  const infoTexto =
    total === 0
      ? ''
      : hayConsulta
        ? `${visibles.length} de ${total} ${total === 1 ? 'juego' : 'juegos'}`
        : `${total} ${total === 1 ? 'juego' : 'juegos'} en tu colección`;

  const limpiarBusqueda = () => {
    setTexto('');
    document.getElementById('collection-search-input')?.focus();
  };

  const handleEditarEntrada = useCallback((entrada: EntradaLista) => {
    setEntradaEditando(entrada);
  }, []);

  const handleEliminarEntrada = useCallback(
    (entrada: EntradaLista) => {
      const idEntrada = entrada.miId;
      if (
        !window.confirm(
          '¿Estás seguro de que quieres eliminar este videojuego de tu lista personal?',
        )
      ) {
        return;
      }

      apiFetch(`/lista/${idEntrada}`, { method: 'DELETE', token })
        .then((response) => {
          if (!response.ok) {
            throw new Error('No se pudo eliminar el videojuego de tu lista.');
          }
          marcarIdLista(entrada.idUsuario, parseInt(String(entrada.idVideojuego), 10), false);
          showToast('¡Videojuego eliminado con éxito de tu colección!', 'success');
          setEliminandoId(idEntrada);
          setTimeout(() => {
            setEntradas((actuales) => actuales.filter((actual) => actual.miId !== idEntrada));
            setEliminandoId(null);
          }, 300);
        })
        .catch((error) => {
          console.error('Error al eliminar entrada:', error);
          showToast(
            error instanceof Error && error.message
              ? error.message
              : 'Error al eliminar el videojuego.',
            'error',
          );
        });
    },
    [showToast, token],
  );

  const elegirAleatorio = (
    candidatos: RegistroEntrada[],
    excluirMiId?: number | null,
  ): RegistroEntrada | null => {
    if (candidatos.length === 0) return null;
    const disponibles =
      excluirMiId != null && candidatos.length > 1
        ? candidatos.filter((item) => item.entrada.miId !== excluirMiId)
        : candidatos;
    const indice = Math.min(
      disponibles.length - 1,
      Math.floor(Math.random() * disponibles.length),
    );
    return disponibles[Math.max(0, indice)] ?? null;
  };

  const abrirElegirPorMi = () => {
    setPickTag('');
    setPickDev('');
    setPickResultado(elegirAleatorio(pendientes));
    setPickAbierto(true);
  };

  const handleCambiarPickTag = (valor: string) => {
    setPickTag(valor);
    setPickResultado(null);
  };

  const handleCambiarPickDev = (valor: string) => {
    setPickDev(valor);
    setPickResultado(null);
  };

  const handleLimpiarFiltrosPick = () => {
    setPickTag('');
    setPickDev('');
    setPickResultado(null);
  };

  const handleElegirJuego = () => {
    setPickResultado(elegirAleatorio(candidatosPick, pickResultado?.entrada.miId ?? null));
  };

  const handleLogout = () => {
    logout();
    showToast('¡Sesión cerrada correctamente!', 'success');
    setTimeout(() => navigate('/login'), 800);
  };

  const handleEliminarCuenta = async () => {
    const confirmar = window.confirm(
      '¿Seguro que quieres eliminar tu cuenta? Se borrarán también todos los juegos de tu lista y esta acción no se puede deshacer.',
    );
    if (!confirmar) return;

    setBorrandoCuenta(true);
    const resultado = await eliminarCuenta();
    if (resultado === 'deleted') {
      clearAuth();
      showToast('¡Cuenta eliminada correctamente!', 'success');
      setTimeout(() => navigate('/'), 1200);
    } else if (resultado === 'session-expired') {
      clearAuth();
      showToast('Tu sesión ha caducado. Inicia sesión de nuevo.', 'error');
      setTimeout(() => navigate('/login'), 1200);
    } else {
      showToast('No se pudo eliminar la cuenta. Inténtalo de nuevo.', 'error');
      setBorrandoCuenta(false);
    }
  };

  if (!user || miId == null) {
    return <Navigate to="/login" replace />;
  }

  const nombreEditando = entradaEditando
    ? juegosMap.get(entradaEditando.idVideojuego)?.nombre ??
      juegosMap.get(Number(entradaEditando.idVideojuego))?.nombre ??
      ''
    : '';

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar />

      <main id="contenido-principal" className="app-main app-main--block">
        <div id="list-view" className="list-view">
          <div className="user-profile-header">
            <div className="profile-left">
              <div className="profile-avatar-container">
                <UserAvatar
                  id="user-avatar"
                  url={user.urlImagen}
                  nombre={user.nombre || 'U'}
                  size="lg"
                />
              </div>
              <div className="profile-info">
                <h2>
                  ¡Hola, <span id="user-name-span">{user.nombre}</span>!
                </h2>
                <p>Gestiona tu colección y progreso de videojuegos.</p>
              </div>
            </div>
            <div className="profile-right">
              <Link
                to="/cuenta"
                className="profile-action-link"
                onPointerEnter={precargarCuenta}
                onFocus={precargarCuenta}
              >
                Ajustes de cuenta
              </Link>
              <ShareButton
                id="btn-compartir-mi-lista"
                className="profile-action-link"
                url={urlLista(user.nombre || '')}
                title={`Lista de ${user.nombre || 'un usuario'} en GameBoXD`}
                text="Mira mi lista de videojuegos en GameBoXD"
                label="Compartir lista"
                ariaLabel="Compartir mi lista"
              />
              <Link
                to={rutaLista(user.nombre || '')}
                className="profile-action-link"
                onPointerEnter={precargarPerfil}
                onFocus={precargarPerfil}
              >
                Ver mi lista pública
              </Link>
              <button
                id="btn-delete-account"
                className="delete-account-button"
                type="button"
                disabled={borrandoCuenta}
                onClick={handleEliminarCuenta}
              >
                Eliminar cuenta
              </button>
              <button id="btn-logout" className="logout-button" type="button" onClick={handleLogout}>
                Cerrar Sesión
              </button>
            </div>
          </div>

          <div className="collection-title-row">
            <h1 className="section-title">Mi Colección</h1>
            <button
              id="btn-elegir-por-mi"
              className="pick-for-me-button"
              type="button"
              aria-haspopup="dialog"
              disabled={cargando}
              onClick={abrirElegirPorMi}
            >
              Elige por mí
            </button>
          </div>

          <div
            id="collection-controls"
            className={`collection-controls${total === 0 ? ' hidden' : ''}`}
          >
            <div className="collection-field">
              <label htmlFor="collection-search-input">Buscar en tu colección</label>
              <div className="collection-search-box">
                <img src={assetUrl('/img/search.svg')} alt="" className="collection-search-icon" />
                <input
                  type="search"
                  id="collection-search-input"
                  className="collection-search-input"
                  placeholder="Título o estudio..."
                  autoComplete="off"
                  spellCheck={false}
                  value={texto}
                  onChange={(event) => setTexto(event.target.value)}
                />
                <button
                  type="button"
                  id="btn-clear-collection-search"
                  className={`collection-clear-button${!hayConsulta ? ' hidden' : ''}`}
                  aria-label="Limpiar la búsqueda"
                  onClick={limpiarBusqueda}
                >
                  &times;
                </button>
              </div>
            </div>

            <div className="collection-field collection-field-sort">
              <label htmlFor="collection-sort-select">Ordenar por</label>
              <select
                id="collection-sort-select"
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

          <p
            id="collection-results-info"
            className="collection-results-info"
            role="status"
            aria-live="polite"
          >
            {infoTexto}
          </p>

          {cargando && <LoadingSpinner variant="list" />}

          {!cargando && total === 0 && (
            <div id="empty-list-message" className="empty-list-message">
              <img src={assetUrl('/img/search-empty.svg')} alt="Lista Vacía" className="empty-img" />
              <h3>Tu colección está vacía</h3>
              <p>
                No has añadido videojuegos a tu lista personal todavía. ¡Regresa al inicio para
                descubrir y guardar nuevos títulos!
              </p>
              <Link to="/" className="browse-link-button">
                Explorar Videojuegos
              </Link>
            </div>
          )}

          <div
            id="no-results-message"
            className={`no-results-message${!sinResultados ? ' hidden' : ''}`}
          >
            <h3>Sin resultados</h3>
            <p>
              Ningún juego de tu colección coincide con{' '}
              <strong id="no-results-query">&quot;{texto.trim()}&quot;</strong>.
            </p>
            <button
              type="button"
              id="btn-clear-filters"
              className="btn-secondary"
              onClick={limpiarBusqueda}
            >
              Limpiar búsqueda
            </button>
          </div>

          <div id="game-grid" className={`game-grid${sinResultados ? ' hidden' : ''}`}>
            {visibles.map((registro) => (
              <GameListCard
                key={registro.entrada.miId}
                registro={registro}
                eliminando={eliminandoId === registro.entrada.miId}
                onEditar={handleEditarEntrada}
                onEliminar={handleEliminarEntrada}
              />
            ))}
          </div>
        </div>
      </main>

      <Footer />

      <div
        id="edit-modal"
        className={`modal${entradaEditando ? '' : ' hidden'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-game-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) setEntradaEditando(null);
        }}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2 id="modal-game-title">
              {entradaEditando ? `Editar: ${nombreEditando}` : 'Editar entrada'}
            </h2>
            <button
              id="close-modal-btn"
              className="close-modal"
              type="button"
              aria-label="Cerrar modal de edición"
              onClick={() => setEntradaEditando(null)}
            >
              &times;
            </button>
          </div>
          {entradaEditando && (
            <EditarEntradaForm
              key={entradaEditando.miId}
              entrada={entradaEditando}
              token={token}
              onCancel={() => setEntradaEditando(null)}
              onGuardado={(entrada) => {
                setEntradaEditando(null);
                cargarMiLista(entrada.idUsuario);
              }}
              showToast={showToast}
            />
          )}
        </div>
      </div>

      <div
        id="pick-modal"
        className={`modal${pickAbierto ? '' : ' hidden'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pick-modal-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) setPickAbierto(false);
        }}
      >
        <div className="modal-content pick-modal-content">
          <div className="modal-header">
            <h2 id="pick-modal-title">Elige por mí</h2>
            <button
              id="close-pick-modal-btn"
              className="close-modal"
              type="button"
              aria-label="Cerrar selector aleatorio"
              onClick={() => setPickAbierto(false)}
            >
              &times;
            </button>
          </div>

          <div className="pick-form">
            <p className="pick-intro">
              Un juego aleatorio de tu lista de <strong>No Empezado</strong>. Puedes filtrar por
              etiqueta o desarrolladora.
            </p>

            {pendientes.length === 0 ? (
              <div id="pick-empty" className="pick-empty" role="status">
                No tienes juegos marcados como No Empezado. Cambia el estado de algún juego y vuelve
                a intentarlo.
              </div>
            ) : (
              <>
                <div className="pick-filters">
                  <div className="pick-field">
                    <label htmlFor="pick-tag-filter">Etiqueta</label>
                    <select
                      id="pick-tag-filter"
                      value={pickTag}
                      onChange={(event) => handleCambiarPickTag(event.target.value)}
                    >
                      <option value="">Todas las etiquetas</option>
                      {tagsDisponibles.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pick-field">
                    <label htmlFor="pick-dev-filter">Desarrolladora</label>
                    <select
                      id="pick-dev-filter"
                      value={pickDev}
                      onChange={(event) => handleCambiarPickDev(event.target.value)}
                    >
                      <option value="">Todas las desarrolladoras</option>
                      {devsDisponibles.map((dev) => (
                        <option key={dev} value={dev}>
                          {dev}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <p id="pick-count" className="pick-count" role="status" aria-live="polite">
                  {candidatosPick.length === 0
                    ? 'No hay juegos pendientes con esos filtros.'
                    : `${candidatosPick.length} ${
                        candidatosPick.length === 1 ? 'juego disponible' : 'juegos disponibles'
                      }`}
                </p>

                {resultadoPick ? (
                  <PickResultadoCard registro={resultadoPick} />
                ) : candidatosPick.length > 0 ? (
                  <p className="pick-placeholder">
                    Elige los filtros que quieras y pulsa «Elegir juego».
                  </p>
                ) : (
                  <div className="pick-empty" role="status">
                    No hay juegos pendientes con esos filtros. Prueba a quitar alguno.
                  </div>
                )}

                <div className="pick-actions">
                  {(pickTag || pickDev) && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleLimpiarFiltrosPick}
                    >
                      Limpiar filtros
                    </button>
                  )}
                  <button
                    type="button"
                    id="btn-pick-game"
                    className="btn-primary"
                    disabled={candidatosPick.length === 0}
                    onClick={handleElegirJuego}
                  >
                    {resultadoPick ? 'Elegir otro' : 'Elegir juego'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
