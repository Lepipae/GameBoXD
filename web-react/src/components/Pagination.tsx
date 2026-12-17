import { memo } from 'react';

interface PaginationProps {
  hasMore: boolean;
  disabled?: boolean;
  onLoadMore: () => void;
}

export const Pagination = memo(function Pagination({
  hasMore,
  disabled = false,
  onLoadMore,
}: PaginationProps) {
  return (
    <div
      id="contenedor-cargar-mas"
      style={{ display: hasMore ? undefined : 'none', margin: '32px auto 0', textAlign: 'center' }}
    >
      <button
        id="btn-cargar-mas"
        className="btn-cargar-mas"
        type="button"
        disabled={!hasMore || disabled}
        onClick={onLoadMore}
      >
        {hasMore ? 'Cargar más' : 'No hay más juegos'}
      </button>
    </div>
  );
});
