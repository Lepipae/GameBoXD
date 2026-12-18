import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { GameImage } from '../components/GameImage';
import { ErrorOverlay } from '../components/ErrorOverlay';
import { cargarHeroPortada, cargarRecomendacionesPortada } from '../services/portada';
import { precargarRuta } from '../services/prefetchRutas';
import { assetUrl } from '../utils/basePath';
import type { ResumenVideojuego } from '../types/api';

const RECOMMENDATION_WIDTHS = [200, 260, 300];
const RECOMMENDATION_SIZES = '(max-width: 600px) 100vw, (max-width: 900px) 45vw, 260px';
const precargarBusqueda = () => precargarRuta('busqueda');
const precargarDetalle = () => precargarRuta('detalle');

export function HomePage() {
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [hero, setHero] = useState<ResumenVideojuego | null>(null);
  const [recomendaciones, setRecomendaciones] = useState<ResumenVideojuego[]>([]);
  const [errorRed, setErrorRed] = useState(false);

  useEffect(() => {
    let activo = true;

    const cargarHero = async () => {
      try {
        const juego = await cargarHeroPortada();
        if (activo) setHero(juego);
      } catch (error) {
        console.error('Error cargando el hero:', error);
        if (activo) setHero(null);
      }
    };

    const cargarRecomendaciones = async () => {
      try {
        const lista = await cargarRecomendacionesPortada();
        if (activo) setRecomendaciones(lista);
      } catch (error) {
        console.error('Error fetching video games:', error);
        if (activo) setErrorRed(true);
      }
    };

    cargarHero();
    cargarRecomendaciones();

    return () => {
      activo = false;
    };
  }, []);

  const buscar = (texto: string) => {
    const limpio = texto.trim();
    if (limpio) {
      navigate(`/busqueda?q=${encodeURIComponent(limpio)}`);
    }
  };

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
              aria-label="Buscar"
              onPointerEnter={precargarBusqueda}
              onFocus={precargarBusqueda}
              onClick={() => buscar(searchInputRef.current?.value ?? '')}
            >
              <img src={assetUrl('/img/search.svg')} alt="" />
            </button>
            <input
              type="text"
              className="search-input"
              placeholder="Encuentra tus juegos favoritos"
              aria-label="Buscar videojuegos"
              ref={searchInputRef}
              onFocus={precargarBusqueda}
              onKeyDown={(event) => {
                if (event.key === 'Enter') buscar(event.currentTarget.value);
              }}
            />
          </div>
        </div>

        <section className="hero-section">
          <div className="hero-left">
            <h2>
              Lo más reseñado
              <br />
              en GameBoXD
            </h2>
          </div>
          <div className="hero-middle">
            <img src={assetUrl('/img/flecha.svg')} alt="Siguiente" className="hero-arrows" />
          </div>

          <div className="hero-right" id="hero-right" hidden={!hero}>
            {hero && (
              <Link
                id="hero-enlace"
                to={`/juego/${hero.miId}`}
                onPointerEnter={precargarDetalle}
                onFocus={precargarDetalle}
              >
                <GameImage
                  id="hero-imagen"
                  url={hero.urlImagen}
                  alt={hero.nombre || ''}
                  title={hero.nombre || ''}
                  className="hero-image"
                  width={600}
                  height={338}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                />
              </Link>
            )}
          </div>
        </section>

        <section className="recommendations-section">
          <h1 className="section-title">Recomendaciones</h1>
          <div className="contenedor-recomendaciones">
            {Array.from({ length: 4 }).map((_, index) => {
              const juego = recomendaciones[index];
              return (
                <div className="recomendacion" id={`r${index + 1}`} key={index}>
                  {juego && (
                    <Link
                      to={`/juego/${juego.miId}`}
                      onPointerEnter={precargarDetalle}
                      onFocus={precargarDetalle}
                    >
                      <GameImage
                        url={juego.urlImagen}
                        alt={juego.nombre}
                        title={juego.nombre}
                        widths={RECOMMENDATION_WIDTHS}
                        sizes={RECOMMENDATION_SIZES}
                        loading={index === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        fetchPriority="low"
                      />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="descripcion-section">
          <h1 className="section-title">Que es GameBoXD</h1>
          <div className="parrafo">
            <p className="contenido">
              GameBoXD es una red social en la que puedes reseñar y compartir experiencias de tus
              juegos favoritos con el resto del mundo, ademas de descubrir nuevos juegos que a lo
              mejor no conocias y te pueden interesar, crea tu perfil, haz tu lista y comparte tus
              opiniones con el mundo
            </p>
            <p className="contenido">
              Este es un proyecto realizado por alumnos del IES Virgen de la Paloma, no esta
              preparado para uso publico, es una demostracion de lo aprendido en el curso de
              Desarrollo de Aplicaciones Multiplataforma
            </p>
            <p className="contenido">
              El codigo es publico disponible y de libre uso en nuestro repositorio de GitHub, puedes
              acceder desde el icono en el pie de pagina
            </p>
          </div>
        </section>
      </main>

      <Footer />
      {errorRed && <ErrorOverlay simple />}
    </>
  );
}
