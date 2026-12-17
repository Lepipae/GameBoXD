import { useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { saveReturnUrl } from '../services/redirect';

interface ProtectedRouteProps {
  children: ReactNode;
  /**
   * Exige que la sesión tenga rol administrador. Si falta el rol o es otro,
   * redirige a la portada sin mostrar la vista. La API valida igualmente el
   * permiso en cada petición, así que esto es solo la primera barrera.
   */
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  useState(() => {
    if (!isAuthenticated) {
      saveReturnUrl(`${location.pathname}${location.search}`);
    }
    return true;
  });

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user?.rol !== 'administrador') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
