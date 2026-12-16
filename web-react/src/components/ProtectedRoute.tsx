import { useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { saveReturnUrl } from '../services/redirect';

interface ProtectedRouteProps {
  children: ReactNode;
  /**
   * Si la sesión incluye el rol (el backend actual no lo expone en el perfil
   * público), exige administrador. Sin rol en sesión deja pasar: la API valida
   * el permiso real de escritura con el token.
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

  if (requireAdmin && user?.rol && user.rol !== 'administrador') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
