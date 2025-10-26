'use client';

import { useAuth, type UserRole } from '@/contexts/auth-context';
import { AccessDenied } from './access-denied';

interface RouteGuardProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
  requireAuth?: boolean;
  fallback?: 'error' | 'redirect';
}

/**
 * Componente para proteger rutas según autenticación y rol del usuario
 * 
 * @param children - Contenido a mostrar si el usuario tiene acceso
 * @param requiredRole - Rol requerido para acceder (opcional)
 * @param requireAuth - Si se requiere autenticación (por defecto true)
 * @param fallback - Qué mostrar en caso de acceso denegado (por defecto 'error')
 *                   'error' muestra página de error, 'redirect' redirige automáticamente
 * 
 * Ejemplos:
 * - <RouteGuard> solo requiere autenticación
 * - <RouteGuard requiredRole="tourist"> requiere ser turista
 * - <RouteGuard requiredRole="establishment"> requiere ser establecimiento
 * - <RouteGuard fallback="redirect"> redirige automáticamente
 */
export function RouteGuard({ 
  children, 
  requiredRole,
  requireAuth = true,
  fallback = 'error',
}: RouteGuardProps) {
  const { isLoggedIn, user, loading } = useAuth();

  // Mostrar loading mientras se verifica la autenticación
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  // Verificar si requiere autenticación
  if (requireAuth && !isLoggedIn) {
    if (fallback === 'error') {
      return <AccessDenied reason="not-authenticated" />;
    }
    // El redirect se haría en un useEffect (no implementado aquí por SSR)
    return null;
  }

  // Verificar si requiere un rol específico
  if (requiredRole && user?.role !== requiredRole) {
    if (fallback === 'error') {
      if (requiredRole === 'tourist') {
        return <AccessDenied reason="tourist-only" />;
      } else if (requiredRole === 'establishment') {
        return <AccessDenied reason="establishment-only" />;
      }
      return <AccessDenied reason="forbidden" />;
    }
    // El redirect se haría en un useEffect (no implementado aquí por SSR)
    return null;
  }

  return <>{children}</>;
}
