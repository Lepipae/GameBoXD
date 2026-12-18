import { useState } from 'react';
import { tieneUrlImagen } from '../services/imagenes';

export type UserAvatarSize = 'sm' | 'md' | 'lg' | 'xl';

interface UserAvatarProps {
  url?: string | null;
  nombre: string;
  size?: UserAvatarSize;
  className?: string;
  id?: string;
}

const URL_HTTP = /^https?:\/\/\S+$/i;

/**
 * Avatar de usuario a partir de un enlace externo.
 *
 * La imagen se recorta sola en un círculo con `object-fit: cover` desde CSS:
 * no hay subida de archivos ni recorte manual. Si no hay enlace, el enlace no
 * es http(s) o la imagen falla, se muestran las iniciales del usuario.
 */
export function UserAvatar({ url, nombre, size = 'md', className, id }: UserAvatarProps) {
  const clave = String(url ?? '');
  const [fallo, setFallo] = useState<string | null>(null);
  const urlLimpia = tieneUrlImagen(url) ? url.trim() : '';
  const mostrarImagen = URL_HTTP.test(urlLimpia) && fallo !== clave;
  const inicial = (nombre || 'U').trim().charAt(0).toUpperCase() || 'U';

  return (
    <span
      id={id}
      className={`user-avatar user-avatar--${size}${className ? ` ${className}` : ''}`}
    >
      {mostrarImagen ? (
        <img
          key={clave}
          src={urlLimpia}
          alt={`Avatar de ${nombre || 'usuario'}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFallo(clave)}
        />
      ) : (
        <span className="user-avatar__inicial" aria-hidden="true">
          {inicial}
        </span>
      )}
    </span>
  );
}
