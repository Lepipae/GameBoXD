import { memo } from 'react';

interface LoadingSpinnerProps {
  variant?: 'search' | 'list';
}

export const LoadingSpinner = memo(function LoadingSpinner({
  variant = 'search',
}: LoadingSpinnerProps) {
  if (variant === 'list') {
    return (
      <div id="list-loader" className="list-loader" role="status">
        <div className="spinner"></div>
        <p>Conectando con la base de datos y cargando tus juegos...</p>
      </div>
    );
  }

  return (
    <div id="search-loader" className="search-loader" role="status">
      <div className="search-loader-spinner"></div>
      <p>Conectando con la base de datos...</p>
    </div>
  );
});
