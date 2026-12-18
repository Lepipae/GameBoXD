import { memo } from 'react';
import { Link } from 'react-router-dom';
import { precargarRuta } from '../services/prefetchRutas';
import type { ResumenVideojuego } from '../types/api';
import { GameImage } from './GameImage';

const precargarDetalle = () => precargarRuta('detalle');

interface GameCardProps {
  juego: ResumenVideojuego;
}

const CARD_WIDTHS = [200, 300];

/** Tarjeta de resultado de búsqueda (.game-search-card). */
export const GameCard = memo(function GameCard({ juego }: GameCardProps) {
  return (
    <Link
      to={`/juego/${juego.miId}`}
      className="game-search-card"
      title={juego.nombre}
      onPointerEnter={precargarDetalle}
      onFocus={precargarDetalle}
    >
      <div className="card-img-container">
        <GameImage
          url={juego.urlImagen}
          alt={juego.nombre}
          widths={CARD_WIDTHS}
          sizes="180px"
          loading="lazy"
          decoding="async"
          fetchPriority="low"
        />
      </div>
      <div className="game-card-title">
        <span>{juego.nombre}</span>
      </div>
    </Link>
  );
});
