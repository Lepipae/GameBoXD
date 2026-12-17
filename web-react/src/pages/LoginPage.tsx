import { useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import { clearReturnUrl, getLoginRedirectUrl, getReturnUrl } from '../services/redirect';
import type { RegistroPayload } from '../types/api';
import '../styles/login.css';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [loginNombre, setLoginNombre] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const loginInFlight = useRef(false);

  const [regNombre, setRegNombre] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [registerError, setRegisterError] = useState('');
  const [registerSuccess, setRegisterSuccess] = useState('');

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    if (loginInFlight.current) return;
    setLoginError('');

    if (!loginNombre || !loginPassword) {
      setLoginError('Usuario y contraseña son requeridos.');
      return;
    }

    loginInFlight.current = true;
    setIsLoggingIn(true);

    try {
      const session = await login(loginNombre, loginPassword);
      if (session) {
        const returnUrl = getReturnUrl() || getLoginRedirectUrl(location.search);
        clearReturnUrl();
        navigate(returnUrl, { replace: true });
      } else {
        setLoginError('Credenciales inválidas. Inténtalo de nuevo.');
      }
    } catch (error) {
      console.error('Error in login:', error);
      setLoginError('Error de conexión con el servidor.');
    } finally {
      loginInFlight.current = false;
      setIsLoggingIn(false);
    }
  };

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    setRegisterError('');
    setRegisterSuccess('');

    if (regPassword.length < 8) {
      setRegisterError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    try {
      const payload: RegistroPayload = {
        nombre: regNombre,
        contrasenia: regPassword,
        rol: 'usuarioNormal',
        miId: 0,
      };
      const response = await apiFetch('/usuarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setRegisterSuccess(
          'Usuario creado con éxito. Ahora puedes iniciar sesión en la columna izquierda.',
        );
        setRegNombre('');
        setRegPassword('');
      } else {
        setRegisterError(
          'Error al crear el usuario. Puede que el nombre ya esté en uso o los datos sean inválidos.',
        );
      }
    } catch (error) {
      console.error('Error in registration:', error);
      setRegisterError('Error de conexión con el servidor.');
    }
  };

  return (
    <>
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>
      <Navbar variant="login" />

      <main id="contenido-principal" className="login-container">
        <section className="auth-column login-section">
          <h2>Iniciar Sesión</h2>
          <form id="login-form" onSubmit={handleLogin}>
            <div className="input-group">
              <label htmlFor="login-username">Nombre de Usuario</label>
              <input
                type="text"
                id="login-username"
                required
                value={loginNombre}
                onChange={(event) => setLoginNombre(event.target.value)}
              />
            </div>
            <div className="input-group">
              <label htmlFor="login-password">Contraseña</label>
              <input
                type="password"
                id="login-password"
                required
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
              />
            </div>
            <button
              type="submit"
              className="auth-button"
              disabled={isLoggingIn}
              aria-busy={isLoggingIn}
            >
              {isLoggingIn ? (
                <>
                  <span className="auth-spinner" aria-hidden="true" />
                  Iniciando sesión…
                </>
              ) : (
                'Entrar'
              )}
            </button>
            <div id="login-error" className="error-msg" role="alert">
              {loginError}
            </div>
          </form>
        </section>

        <div className="divider"></div>

        <section className="auth-column register-section">
          <h2>Crear Cuenta</h2>
          <form id="register-form" onSubmit={handleRegister}>
            <div className="input-group">
              <label htmlFor="reg-username">Nombre de Usuario</label>
              <input
                type="text"
                id="reg-username"
                required
                value={regNombre}
                onChange={(event) => setRegNombre(event.target.value)}
              />
            </div>
            <div className="input-group">
              <label htmlFor="reg-password">Contraseña (Mín. 8 caracteres)</label>
              <input
                type="password"
                id="reg-password"
                required
                minLength={8}
                value={regPassword}
                onChange={(event) => setRegPassword(event.target.value)}
              />
            </div>
            <button type="submit" className="auth-button">
              Registrarse
            </button>
            <div id="register-error" className="error-msg" role="alert">
              {registerError}
            </div>
            <div id="register-success" className="success-msg" role="status">
              {registerSuccess}
            </div>
          </form>
        </section>
      </main>
    </>
  );
}
