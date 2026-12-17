import { memo } from 'react';
import { assetUrl } from '../utils/basePath';

interface ErrorOverlayProps {
  mensaje?: string;
  onReintentar?: () => void;
  /** Variante de la portada: solo la imagen, a pantalla completa. */
  simple?: boolean;
}

export const ErrorOverlay = memo(function ErrorOverlay({
  mensaje,
  onReintentar,
  simple = false,
}: ErrorOverlayProps) {
  return (
    <div
      id="error-pistachos-overlay"
      className={`error-pistachos-overlay${simple ? ' error-pistachos-overlay--simple' : ''}`}
      role="alert"
    >
      <img
        src={assetUrl('/img/error-pistachos.svg')}
        alt="Error de conexión con la API"
        className="error-pistachos-img"
      />
      {!simple && mensaje && <p className="error-pistachos-msg">{mensaje}</p>}
      {!simple && onReintentar && (
        <button type="button" className="error-pistachos-retry" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
});
