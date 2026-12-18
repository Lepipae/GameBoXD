import { memo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { precargarRuta, type RutaApp } from '../services/prefetchRutas';
import { saveReturnUrl } from '../services/redirect';
import { assetUrl } from '../utils/basePath';

const precargar = (ruta: RutaApp) => () => precargarRuta(ruta);
const precargarLogin = precargar('login');
const precargarBusqueda = precargar('busqueda');
const precargarMiLista = precargar('miLista');
const precargarInsertar = precargar('insertar');
const precargarAdmin = precargar('admin');

interface NavbarProps {
  /** 'standard' = cabecera con sesión; 'login' = Volver + título; 'insert' = Volver al inicio */
  variant?: 'standard' | 'login' | 'insert';
  /** Título central en la variante standard (detalle de juego). */
  title?: string;
}

export const Navbar = memo(function Navbar({ variant = 'standard', title }: NavbarProps) {
  const { isAuthenticated, user } = useAuth();
  const esAdmin = user?.rol === 'administrador';
  const location = useLocation();
  const navigate = useNavigate();

  const guardarRetorno = () => {
    saveReturnUrl(`${location.pathname}${location.search}`);
  };

  const precargarUsuario = isAuthenticated ? precargarMiLista : precargarLogin;
  const precargarLista = isAuthenticated ? precargarMiLista : precargarLogin;

  if (variant === 'login') {
    return (
      <header className="main-header">
        <div className="header-left">
          <Link to="/" className="nav-button">
            Volver
          </Link>
        </div>
        <div className="header-center">
          <h1>Acceso de Usuario</h1>
        </div>
        <div className="header-right"></div>
      </header>
    );
  }

  if (variant === 'insert') {
    return (
      <header className="main-header">
        <div className="header-left">
          <Link to="/" className="nav-button">
            Volver al inicio
          </Link>
        </div>
        <div className="header-center">
          <Link to="/" className="brand-link">
            <h1>GameBoXD</h1>
          </Link>
        </div>
        <div className="header-right">
          <Link to="/" aria-label="Ir al inicio">
            <img src={assetUrl('/img/logo-gameboxd.svg')} alt="GameBoXD Logo" className="logo" />
          </Link>
        </div>
      </header>
    );
  }

  return (
    <header className="main-header">
      <div className="header-left">
        <Link
          to={isAuthenticated ? '/miLista' : '/login'}
          className="icon-button"
          aria-label="Usuario"
          id="btn-user-icon"
          onPointerEnter={precargarUsuario}
          onFocus={precargarUsuario}
          onClick={() => {
            if (!isAuthenticated) guardarRetorno();
          }}
        >
          <img src={assetUrl('/img/user.svg')} alt="" />
        </Link>

        {!isAuthenticated && (
          <Link
            to="/login"
            id="link-login"
            className="nav-button-link"
            onPointerEnter={precargarLogin}
            onFocus={precargarLogin}
            onClick={guardarRetorno}
          >
            <span id="btn-login" className="nav-button">
              Iniciar sesión
            </span>
          </Link>
        )}

        <button
          id="btn-todos-juegos"
          className="nav-button"
          type="button"
          onPointerEnter={precargarBusqueda}
          onFocus={precargarBusqueda}
          onClick={() => navigate('/busqueda')}
        >
          Ver todos los juegos
        </button>

        <Link
          to="/miLista"
          id="link-mi-lista"
          className="miLista-link"
          aria-label="Mi lista"
          onPointerEnter={precargarLista}
          onFocus={precargarLista}
          onClick={() => {
            if (!isAuthenticated) guardarRetorno();
          }}
        >
          {isAuthenticated ? (
            <span id="btn-mi-lista" className="nav-button">
              Mi lista
            </span>
          ) : null}
        </Link>

        {isAuthenticated && esAdmin && (
          <Link
            to="/insertar"
            id="link-insertar"
            className="nav-button-link"
            onPointerEnter={precargarInsertar}
            onFocus={precargarInsertar}
          >
            <span id="btn-insertar" className="nav-button">
              Añadir juego
            </span>
          </Link>
        )}

        {isAuthenticated && esAdmin && (
          <Link
            to="/admin"
            id="link-admin"
            className="nav-button-link"
            onPointerEnter={precargarAdmin}
            onFocus={precargarAdmin}
          >
            <span id="btn-admin" className="nav-button">
              Admin
            </span>
          </Link>
        )}
      </div>

      <div className="header-center">
        {title ? (
          <h1 id="titulo">{title}</h1>
        ) : (
          <Link to="/" className="brand-link">
            <h1>GameBoXD</h1>
          </Link>
        )}
      </div>

      <div className="header-right">
        <Link to="/" aria-label="Ir al inicio">
          <img src={assetUrl('/img/logo-gameboxd.svg')} alt="GameBoXD Logo" className="logo" />
        </Link>
      </div>
    </header>
  );
});
