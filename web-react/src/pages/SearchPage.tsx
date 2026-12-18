import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { GameCard } from '../components/GameCard';
import { ErrorOverlay } from '../components/ErrorOverlay';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Pagination } from '../components/Pagination';
import { apiFetch } from '../services/api';
import { tieneUrlImagen } from '../services/imagenes';
import { assetUrl } from '../utils/basePath';
import type { OrdenBusqueda, PaginaVideojuegos, ResumenVideojuego } from '../types/api';
import '../styles/busqueda.css';

export const PAGE_SIZE = 24;

const ORDENES: ReadonlyArray<{ valor: OrdenBusqueda; etiqueta: string }> = [
  { valor: 'relevancia', etiqueta: 'Relevancia' },
  { valor: 'alfabetico', etiqueta: 'Alfabético (A-Z)' },
  { valor: 'fecha-salida', etiqueta: 'Fecha de salida (más recientes)' },
];

/** Normaliza el parámetro `orden` de la URL; cualquier valor no válido usa relevancia. */
export function normalizarOrden(valor: string | null | undefined): OrdenBusqueda {
  return valor === 'alfabetico' || valor === 'fecha-salida' || valor === 'relevancia'
    ? valor
    : 'relevancia';
}

interface Busqueda {
  query: string;
  tag: string;
  dev: string;
  devName: string;
  orden: OrdenBusqueda;
}

interface RespuestaPagina {
  juegosPagina: ResumenVideojuego[];
  totalPages: number;
  totalResultados: number | null;
  paginada: boolean;
}

const CACHE_BUSQUEDA_TTL_MS = 120_000;
const MAX_CACHE_BUSQUEDAS = 40;

interface PaginaCacheada {
  resultado: RespuestaPagina;
  expira: number;
}

const cachePaginas = new Map<string, PaginaCacheada>();

export function limpiarCacheBusqueda(): void {
  cachePaginas.clear();
}

/** Descarta juegos sin nombre o sin imagen (como el script original). */
export function filtrarJuegosValidos(juegos: ResumenVideojuego[]): ResumenVideojuego[] {
  return juegos.filter(
    (juego) => juego.nombre && juego.nombre.trim() !== '' && tieneUrlImagen(juego.urlImagen),
  );
}

async function solicitarPagina(busqueda: Busqueda, pagina: number): Promise<RespuestaPagina> {
  const parametros = new URLSearchParams({
    page: String(pagina),
    size: String(PAGE_SIZE),
    orden: busqueda.orden,
  });
  if (busqueda.query.trim()) parametros.set('q', busqueda.query.trim());
  if (busqueda.tag) parametros.set('tag', busqueda.tag);
  if (busqueda.dev && !Number.isNaN(parseInt(busqueda.dev, 10))) {
    parametros.set('dev', String(parseInt(busqueda.dev, 10)));
  }

  const clave = parametros.toString();
  const cacheada = cachePaginas.get(clave);
  if (cacheada && cacheada.expira > Date.now()) {
    return cacheada.resultado;
  }

  const response = await apiFetch(`/videojuegos/pagina?${clave}`);
  if (!response.ok) {
    throw new Error('Error al conectar con la base de datos de videojuegos');
  }
  const datos: unknown = await response.json();
  const cabeceraTotal = response.headers?.get?.('X-Total-Count');

  let resultado: RespuestaPagina;
  if (Array.isArray(datos)) {
    if (cabeceraTotal) {
      const totalCabecera = parseInt(cabeceraTotal, 10);
      const totalPages = Math.ceil(totalCabecera / PAGE_SIZE) || 1;
      resultado = {
        juegosPagina: datos as ResumenVideojuego[],
        totalPages,
        totalResultados: Number.isNaN(totalCabecera) ? null : totalCabecera,
        paginada: true,
      };
    } else {
      const desde = pagina * PAGE_SIZE;
      resultado = {
        juegosPagina: (datos as ResumenVideojuego[]).slice(desde, desde + PAGE_SIZE),
        totalPages: Math.ceil(datos.length / PAGE_SIZE) || 1,
        totalResultados: null,
        paginada: false,
      };
    }
  } else {
    const paginado = datos as PaginaVideojuegos;
    resultado = {
      juegosPagina: paginado.content || [],
      totalPages: paginado.totalPages ?? 1,
      totalResultados: typeof paginado.totalElements === 'number' ? paginado.totalElements : null,
      paginada: true,
    };
  }

  cachePaginas.set(clave, {
    resultado,
    expira: Date.now() + CACHE_BUSQUEDA_TTL_MS,
  });
  if (cachePaginas.size > MAX_CACHE_BUSQUEDAS) {
    const primera = cachePaginas.keys().next().value;
    if (primera !== undefined) cachePaginas.delete(primera);
  }
  return resultado;
}

export function SearchPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const query = params.get('q') || '';
  const tag = params.get('tag') || '';
  const dev = params.get('dev') || '';
  const devName = params.get('devName') || '';
  const orden = normalizarOrden(params.get('orden'));

  const [input, setInput] = useState(tag || dev ? '' : query);
  const [juegos, setJuegos] = useState<ResumenVideojuego[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResultados, setTotalResultados] = useState<number | null>(null);
  const [paginada, setPaginada] = useState(true);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [recargaToken, setRecargaToken] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const cacheRef = useRef<ResumenVideojuego[]>([]);
  const cargandoRef = useRef(false);
  const ultimaBusquedaRef = useRef<Busqueda>({ query, tag, dev, devName, orden });

  useEffect(() => {
    let cancelado = false;
    const busqueda: Busqueda = { query, tag, dev, devName, orden };
    ultimaBusquedaRef.current = busqueda;
    setInput(tag || dev ? '' : query);
    // En pantallas táctiles no se abre el teclado solo al entrar: taparía
    // los resultados. En escritorio se mantiene el foco para escribir directo.
    const punteroFino =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: fine)').matches
        : true;
    if (punteroFino) inputRef.current?.focus();

    cacheRef.current = [];
    setJuegos([]);
    setPage(0);
    setTotalPages(1);
    setTotalResultados(null);
    setPaginada(true);
    setCargando(true);
    setError(null);
    cargandoRef.current = true;

    (async () => {
      try {
        const resultado = await solicitarPagina(busqueda, 0);
        if (cancelado) return;
        const validos = filtrarJuegosValidos(resultado.juegosPagina);
        cacheRef.current = validos;
        setJuegos(validos);
        setPage(0);
        setTotalPages(resultado.totalPages);
        setTotalResultados(resultado.totalResultados);
        setPaginada(resultado.paginada);
        setCargando(false);
      } catch (err) {
        if (cancelado) return;
        console.error('Error fetching video games:', err);
        setCargando(false);
        setError(
          err instanceof Error
            ? err
            : new Error('Error al conectar con la base de datos de videojuegos'),
        );
      } finally {
        if (!cancelado) cargandoRef.current = false;
      }
    })();

    return () => {
      cancelado = true;
    };
    // Se recarga cuando cambia la URL (búsqueda interactiva, atrás/adelante) o al reintentar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, recargaToken]);

  const cargarMas = useCallback(async () => {
    if (cargandoRef.current || page + 1 >= totalPages) return;
    const busqueda = ultimaBusquedaRef.current;
    const siguiente = page + 1;
    cargandoRef.current = true;
    setCargandoMas(true);

    try {
      const resultado = await solicitarPagina(busqueda, siguiente);
      const validos = filtrarJuegosValidos(resultado.juegosPagina);
      const existentes = new Set(cacheRef.current.map((juego) => juego.miId));
      const nuevos = validos.filter((juego) => !existentes.has(juego.miId));
      cacheRef.current = [...cacheRef.current, ...nuevos];
      setJuegos(cacheRef.current);
      setPage(siguiente);
      setTotalPages(resultado.totalPages);
      setTotalResultados(resultado.totalResultados);
      setPaginada(resultado.paginada);
    } catch (err) {
      console.error('Error fetching video games:', err);
      setError(
        err instanceof Error
          ? err
          : new Error('Error al conectar con la base de datos de videojuegos'),
      );
    } finally {
      cargandoRef.current = false;
      setCargandoMas(false);
    }
  }, [page, totalPages]);

  const buscar = (texto: string) => {
    const siguientes = new URLSearchParams();
    if (texto.trim()) siguientes.set('q', texto.trim());
    if (orden !== 'relevancia') siguientes.set('orden', orden);
    const queryString = siguientes.toString();
    navigate(queryString ? `/busqueda?${queryString}` : '/busqueda');
  };

  const cambiarOrden = (nuevoOrden: OrdenBusqueda) => {
    const siguientes = new URLSearchParams(location.search);
    if (nuevoOrden === 'relevancia') {
      siguientes.delete('orden');
    } else {
      siguientes.set('orden', nuevoOrden);
    }
    const queryString = siguientes.toString();
    navigate(queryString ? `/busqueda?${queryString}` : '/busqueda');
  };

  const juegosFiltrados = useMemo(() => {
    if (paginada) return juegos;
    if (dev) {
      const devIdInt = parseInt(dev, 10);
      return juegos.filter((juego) => parseInt(String(juego.idDesarrolladora), 10) === devIdInt);
    }
    if (tag) {
      const tagLimpia = tag.trim().toLowerCase();
      return juegos.filter(
        (juego) => juego.tags && juego.tags.some((t) => t.toLowerCase() === tagLimpia),
      );
    }
    const queryLimpia = query.trim().toLowerCase();
    return juegos.filter((juego) => juego.nombre.toLowerCase().includes(queryLimpia));
  }, [juegos, paginada, dev, tag, query]);

  const encontrados = totalResultados ?? juegosFiltrados.length;
  const sinResultados =
    !cargando && !error && juegosFiltrados.length === 0;

  let infoContent: ReactNode;
  if (cargando && juegos.length === 0) {
    infoContent = 'Buscando...';
  } else if (dev) {
    infoContent = (
      <>
        Juegos desarrollados por &quot;<span>{devName || 'Desarrolladora'}</span>&quot; ({encontrados}{' '}
        encontrados)
      </>
    );
  } else if (tag) {
    infoContent = (
      <>
        Juegos con la etiqueta &quot;<span>{tag}</span>&quot; ({encontrados} encontrados)
      </>
    );
  } else if (query.trim()) {
    infoContent = (
      <>
        Resultados para &quot;<span>{query}</span>&quot; ({encontrados} encontrados)
      </>
    );
  } else {
    infoContent = <>Todos los videojuegos ({encontrados})</>;
  }

  const searchLabel = dev
    ? `desarrolladora: ${devName || dev}`
    : tag
      ? `etiqueta: ${tag}`
      : query;

  const mensajeOverlay = error
    ? `${error.message || 'Error al conectar con la base de datos de videojuegos'}. Inténtalo más tarde`
    : '';

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar />

      <main id="contenido-principal" className="app-main">
        <div className="search-container">
          <div className="search-bar">
            <button
              className="search-icon-wrapper"
              type="button"
              id="btn-buscar"
              aria-label="Buscar"
              onClick={() => buscar(input)}
            >
              <img src={assetUrl('/img/search.svg')} alt="" />
            </button>
            <input
              type="text"
              className="search-input"
              id="search-input-field"
              ref={inputRef}
              placeholder="Encuentra tus juegos favoritos"
              aria-label="Buscar videojuegos"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') buscar(input);
              }}
            />
          </div>
        </div>

        <section className="search-results-section">
          <div className="results-toolbar">
            <h2 className="results-info" id="results-info-text" aria-live="polite">
              {infoContent}
            </h2>
            <div className="results-sort">
              <label htmlFor="search-sort-select">Ordenar por</label>
              <select
                id="search-sort-select"
                className="results-sort-select"
                value={orden}
                onChange={(event) => cambiarOrden(normalizarOrden(event.target.value))}
              >
                {ORDENES.map((opcion) => (
                  <option key={opcion.valor} value={opcion.valor}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {cargando && <LoadingSpinner variant="search" />}

          <div
            id="results-grid"
            className="results-grid"
            style={{
              display: cargando ? 'none' : sinResultados ? 'block' : 'grid',
            }}
          >
            {!cargando && !error && sinResultados && (
              <div className="no-results-container">
                <img
                  src={assetUrl('/img/search-empty.svg')}
                  className="no-results-img"
                  alt="Sin resultados"
                />
                <h3>No se encontraron resultados</h3>
                <p>
                  No pudimos encontrar ningún videojuego que coincida con &quot;
                  <span>{searchLabel}</span>&quot;. Revisa la ortografía o intenta con palabras más
                  generales.
                </p>
                <button
                  className="clear-search-btn"
                  type="button"
                  onClick={() => {
                    setInput('');
                    buscar('');
                  }}
                >
                  Ver todos los videojuegos
                </button>
              </div>
            )}

            {!cargando &&
              juegosFiltrados.map((juego) => <GameCard key={juego.miId} juego={juego} />)}
          </div>

          {!cargando && !error && (
            <Pagination
              hasMore={page + 1 < totalPages}
              disabled={cargandoMas}
              onLoadMore={cargarMas}
            />
          )}
        </section>
      </main>

      <Footer />

      {error && (
        <ErrorOverlay
          mensaje={mensajeOverlay}
          onReintentar={() => {
            setError(null);
            setRecargaToken((token) => token + 1);
          }}
        />
      )}
    </>
  );
}
