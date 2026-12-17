import { memo, useMemo, useState, type CSSProperties } from 'react';
import {
  IMAGEN_PLACEHOLDER,
  construirSrcSet,
  optimizarUrlImagen,
  tieneUrlImagen,
} from '../services/imagenes';

type Stage = 'responsive' | 'optimized' | 'original' | 'placeholder' | 'hidden';

export interface GameImageProps {
  url: string | null | undefined;
  alt: string;
  className?: string;
  id?: string;
  title?: string;
  style?: CSSProperties;
  /** Ancho deseado para la versión optimizada (por defecto 300). */
  width?: number;
  /** Alto de recorte; si se indica, el backend recorta a width×height. */
  height?: number;
  /** Anchos candidatos para srcset responsivo. */
  widths?: number[];
  sizes?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  /** Si no hay URL o falla todo, oculta la imagen en vez de usar el placeholder. */
  hideOnUnavailable?: boolean;
}

/**
 * Imagen con la misma cadena de respaldo que `web/recursos/api.js`:
 * versión optimizada del backend → URL original → placeholder local.
 */
function GameImageBase({
  url,
  alt,
  className,
  id,
  title,
  style,
  width = 300,
  height,
  widths,
  sizes,
  loading,
  decoding,
  fetchPriority,
  hideOnUnavailable = false,
}: GameImageProps) {
  const widthsKey = widths ? widths.join(',') : '';
  const original = tieneUrlImagen(url) ? url.trim() : '';
  const srcSet = useMemo(
    () => (original && widths && widths.length > 0 ? construirSrcSet(original, widths) : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [original, widthsKey],
  );
  const optimized = useMemo(
    () => (original ? optimizarUrlImagen(original, width, height) : ''),
    [original, width, height],
  );
  const sortedWidths = useMemo(
    () => (widths ? [...widths].sort((a, b) => a - b) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [widthsKey],
  );

  const initialStage = (): Stage => {
    if (!original) return hideOnUnavailable ? 'hidden' : 'placeholder';
    if (srcSet) return 'responsive';
    if (optimized !== original) return 'optimized';
    return 'original';
  };

  // El estado de respaldo se asocia a las props actuales: si cambian, la imagen
  // vuelve sola a la etapa inicial sin un efecto ni un render extra por montaje.
  const stageKey = `${String(url ?? '')}\u0000${width}\u0000${height ?? ''}\u0000${widthsKey}\u0000${hideOnUnavailable ? '1' : '0'}`;
  const [fallback, setFallback] = useState<{ key: string; stage: Stage } | null>(null);
  const stage = fallback?.key === stageKey ? fallback.stage : initialStage();
  if (stage === 'hidden') {
    return <img alt={alt} id={id} className={className} style={{ ...style, display: 'none' }} />;
  }

  let src: string;
  let renderedSrcSet: string | undefined;
  let renderedSizes: string | undefined;

  switch (stage) {
    case 'responsive': {
      src = optimizarUrlImagen(original, sortedWidths[sortedWidths.length - 1] ?? width);
      renderedSrcSet = srcSet;
      renderedSizes = sizes;
      break;
    }
    case 'optimized':
      src = optimized;
      break;
    case 'original':
      src = original;
      break;
    default:
      src = IMAGEN_PLACEHOLDER;
  }

  const handleError = () => {
    if (stage === 'responsive' || stage === 'optimized') {
      if (original && ((stage === 'responsive' && srcSet) || optimized !== original)) {
        setFallback({ key: stageKey, stage: 'original' });
        return;
      }
    }
    if (stage === 'placeholder') return;
    setFallback({ key: stageKey, stage: hideOnUnavailable ? 'hidden' : 'placeholder' });
  };

  const priorityAttrs = fetchPriority
    ? ({ fetchpriority: fetchPriority } as Record<string, string>)
    : {};

  return (
    <img
      id={id}
      className={className}
      src={src}
      srcSet={renderedSrcSet}
      sizes={renderedSizes}
      alt={alt}
      title={title}
      style={style}
      loading={loading}
      decoding={decoding}
      {...priorityAttrs}
      onError={handleError}
    />
  );
}

/** Memoizado: las listas evitan volver a renderizar cada carátula al filtrar o paginar. */
export const GameImage = memo(GameImageBase);
