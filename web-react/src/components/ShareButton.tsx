import { useToast } from '../context/ToastContext';
import '../styles/compartir.css';

interface ShareButtonProps {
  /** URL absoluta que se comparte. */
  url: string;
  /** Título que recibe la hoja nativa de compartir. */
  title: string;
  /** Texto opcional que recibe la hoja nativa de compartir. */
  text?: string;
  /** Texto visible del botón. */
  label?: string;
  /** Nombre accesible; por defecto «Compartir {title}». */
  ariaLabel?: string;
  id?: string;
  className?: string;
}

/**
 * Botón de compartir reutilizable.
 *
 * Usa la API nativa `navigator.share` cuando existe (móviles y navegadores
 * compatibles). Si no está disponible, copia la URL al portapapeles. Si el
 * usuario cancela la hoja nativa no muestra ningún error.
 */
export function ShareButton({
  url,
  title,
  text,
  label = 'Compartir',
  ariaLabel,
  id,
  className,
}: ShareButtonProps) {
  const { showToast } = useToast();

  const handleClick = async () => {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;

    if (nav && typeof nav.share === 'function') {
      try {
        await nav.share({ title, text, url });
        return;
      } catch (error) {
        if (
          error &&
          typeof error === 'object' &&
          'name' in error &&
          (error as { name?: string }).name === 'AbortError'
        ) {
          return;
        }
      }
    }

    try {
      if (!nav?.clipboard || typeof nav.clipboard.writeText !== 'function') {
        throw new Error('Sin portapapeles');
      }
      await nav.clipboard.writeText(url);
      showToast('Enlace copiado al portapapeles.', 'success');
    } catch {
      showToast(`No se pudo copiar el enlace. Copia esta URL: ${url}`, 'error');
    }
  };

  return (
    <button
      type="button"
      id={id}
      className={`share-button${className ? ` ${className}` : ''}`}
      aria-label={ariaLabel ?? `Compartir ${title}`}
      onClick={handleClick}
    >
      {label}
    </button>
  );
}
