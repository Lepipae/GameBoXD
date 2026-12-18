import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { UserAvatar } from '../components/UserAvatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { eliminarCuenta } from '../services/cuenta';
import { actualizarPerfil, cambiarContrasenia } from '../services/perfil';
import { precargarRuta } from '../services/prefetchRutas';
import '../styles/login.css';
import '../styles/perfil.css';

const precargarMiLista = () => precargarRuta('miLista');
const precargarPerfil = () => precargarRuta('perfil');
const URL_HTTP = /^https?:\/\/\S+$/i;

export function AccountSettingsPage() {
  const { user, token, updateSession, clearAuth } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState(user?.nombre ?? '');
  const [urlImagen, setUrlImagen] = useState(user?.urlImagen ?? '');
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [errorPerfil, setErrorPerfil] = useState('');

  const [contraseniaActual, setContraseniaActual] = useState('');
  const [contraseniaNueva, setContraseniaNueva] = useState('');
  const [contraseniaRepetida, setContraseniaRepetida] = useState('');
  const [cambiandoContrasenia, setCambiandoContrasenia] = useState(false);
  const [errorContrasenia, setErrorContrasenia] = useState('');
  const [borrandoCuenta, setBorrandoCuenta] = useState(false);

  useEffect(() => {
    if (!user) return;
    setNombre(user.nombre ?? '');
    setUrlImagen(user.urlImagen ?? '');
  }, [user]);

  const urlLimpia = urlImagen.trim();
  const urlPreview = URL_HTTP.test(urlLimpia) ? urlLimpia : null;

  const handleGuardarPerfil = async (event: FormEvent) => {
    event.preventDefault();
    setErrorPerfil('');
    const nombreLimpio = nombre.trim();

    if (!nombreLimpio) {
      setErrorPerfil('El nombre de usuario es obligatorio.');
      return;
    }
    if (nombreLimpio.length > 50) {
      setErrorPerfil('El nombre no puede superar los 50 caracteres.');
      return;
    }
    if (urlLimpia && !URL_HTTP.test(urlLimpia)) {
      setErrorPerfil('El enlace de la imagen debe empezar por http:// o https://.');
      return;
    }
    if (!token) {
      setErrorPerfil('Tu sesión ha caducado. Inicia sesión de nuevo.');
      return;
    }

    setGuardandoPerfil(true);
    try {
      const resultado = await actualizarPerfil(
        { nombre: nombreLimpio, urlImagen: urlLimpia || null },
        token,
      );
      updateSession(resultado.usuario, resultado.jwt, resultado.rol);
      setNombre(resultado.usuario.nombre);
      setUrlImagen(resultado.usuario.urlImagen ?? '');
      showToast('Perfil actualizado con éxito.', 'success');
    } catch (error) {
      console.error('Error actualizando el perfil:', error);
      setErrorPerfil(
        error instanceof Error && error.message
          ? error.message
          : 'No se pudo actualizar el perfil. Inténtalo de nuevo.',
      );
    } finally {
      setGuardandoPerfil(false);
    }
  };

  const handleCambiarContrasenia = async (event: FormEvent) => {
    event.preventDefault();
    setErrorContrasenia('');

    if (!contraseniaActual) {
      setErrorContrasenia('Escribe tu contraseña actual.');
      return;
    }
    if (contraseniaNueva.length < 8) {
      setErrorContrasenia('La contraseña nueva debe tener al menos 8 caracteres.');
      return;
    }
    if (contraseniaNueva !== contraseniaRepetida) {
      setErrorContrasenia('Las contraseñas nuevas no coinciden.');
      return;
    }
    if (!token) {
      setErrorContrasenia('Tu sesión ha caducado. Inicia sesión de nuevo.');
      return;
    }

    setCambiandoContrasenia(true);
    try {
      await cambiarContrasenia(
        {
          contraseniaActual,
          contraseniaNueva,
        },
        token,
      );
      setContraseniaActual('');
      setContraseniaNueva('');
      setContraseniaRepetida('');
      showToast('Contraseña actualizada con éxito.', 'success');
    } catch (error) {
      console.error('Error cambiando la contraseña:', error);
      setErrorContrasenia(
        error instanceof Error && error.message
          ? error.message
          : 'No se pudo cambiar la contraseña. Inténtalo de nuevo.',
      );
    } finally {
      setCambiandoContrasenia(false);
    }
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

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar />

      <main id="contenido-principal" className="app-main app-main--block">
        <div className="list-view cuenta-view">
          <div className="cuenta-header">
            <div>
              <p className="profile-eyebrow">Cuenta</p>
              <h1 className="section-title cuenta-title">Ajustes de cuenta</h1>
              <p className="cuenta-subtitle">
                Cambia tu nombre, el enlace de tu avatar y tu contraseña.
              </p>
            </div>
            <div className="cuenta-header-links">
              <Link
                to="/miLista"
                className="profile-action-link"
                onPointerEnter={precargarMiLista}
                onFocus={precargarMiLista}
              >
                Volver a mi lista
              </Link>
              {user?.nombre && (
                <Link
                  to={`/usuario/${encodeURIComponent(user.nombre)}`}
                  className="profile-action-link"
                  onPointerEnter={precargarPerfil}
                  onFocus={precargarPerfil}
                >
                  Ver perfil público
                </Link>
              )}
            </div>
          </div>

          <section className="account-card" aria-labelledby="perfil-form-title">
            <h2 id="perfil-form-title">Perfil</h2>
            <form id="perfil-form" className="account-form" onSubmit={handleGuardarPerfil} noValidate>
              <div className="avatar-editor">
                <UserAvatar
                  id="perfil-avatar-preview"
                  url={urlPreview}
                  nombre={nombre || user?.nombre || 'U'}
                  size="xl"
                />
                <div className="avatar-editor-field">
                  <div className="input-group">
                    <label htmlFor="perfil-avatar-url">Enlace de la imagen de perfil</label>
                    <input
                      id="perfil-avatar-url"
                      name="urlImagen"
                      type="url"
                      inputMode="url"
                      placeholder="https://ejemplo.com/avatar.png"
                      autoComplete="off"
                      spellCheck={false}
                      value={urlImagen}
                      onChange={(event) => setUrlImagen(event.target.value)}
                    />
                  </div>
                  {urlImagen !== '' && (
                    <button
                      type="button"
                      className="btn-secondary avatar-clear-button"
                      onClick={() => setUrlImagen('')}
                    >
                      Quitar imagen
                    </button>
                  )}
                </div>
              </div>
              <p className="field-hint">
                Pega un enlace externo http(s). La imagen se recorta en círculo automáticamente; no
                se suben archivos.
              </p>

              <div className="input-group">
                <label htmlFor="perfil-nombre">Nombre de usuario</label>
                <input
                  id="perfil-nombre"
                  name="nombre"
                  type="text"
                  required
                  maxLength={50}
                  autoComplete="username"
                  value={nombre}
                  onChange={(event) => setNombre(event.target.value)}
                />
              </div>

              <div id="perfil-error" className="error-msg account-feedback" role="alert">
                {errorPerfil}
              </div>
              <div className="account-actions">
                <button type="submit" className="auth-button" disabled={guardandoPerfil}>
                  {guardandoPerfil ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </section>

          <section className="account-card" aria-labelledby="password-form-title">
            <h2 id="password-form-title">Contraseña</h2>
            <form
              id="password-form"
              className="account-form"
              onSubmit={handleCambiarContrasenia}
              noValidate
            >
              <div className="input-group">
                <label htmlFor="password-actual">Contraseña actual</label>
                <input
                  id="password-actual"
                  name="contraseniaActual"
                  type="password"
                  autoComplete="current-password"
                  value={contraseniaActual}
                  onChange={(event) => setContraseniaActual(event.target.value)}
                />
              </div>
              <div className="input-group">
                <label htmlFor="password-nueva">Contraseña nueva (mín. 8 caracteres)</label>
                <input
                  id="password-nueva"
                  name="contraseniaNueva"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={contraseniaNueva}
                  onChange={(event) => setContraseniaNueva(event.target.value)}
                />
              </div>
              <div className="input-group">
                <label htmlFor="password-repetir">Repite la contraseña nueva</label>
                <input
                  id="password-repetir"
                  name="contraseniaRepetida"
                  type="password"
                  autoComplete="new-password"
                  value={contraseniaRepetida}
                  onChange={(event) => setContraseniaRepetida(event.target.value)}
                />
              </div>

              <div id="password-error" className="error-msg account-feedback" role="alert">
                {errorContrasenia}
              </div>
              <div className="account-actions">
                <button type="submit" className="auth-button" disabled={cambiandoContrasenia}>
                  {cambiandoContrasenia ? 'Cambiando…' : 'Cambiar contraseña'}
                </button>
              </div>
            </form>
          </section>

          <section className="account-card danger-zone" aria-labelledby="cuenta-peligro-title">
            <h2 id="cuenta-peligro-title">Eliminar cuenta</h2>
            <p>
              Esta acción borrará tu cuenta y todos los juegos de tu lista. No se puede deshacer.
            </p>
            <button
              id="btn-delete-account-settings"
              className="delete-account-button"
              type="button"
              disabled={borrandoCuenta}
              onClick={handleEliminarCuenta}
            >
              {borrandoCuenta ? 'Eliminando…' : 'Eliminar cuenta'}
            </button>
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}
