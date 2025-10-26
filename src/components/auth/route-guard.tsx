'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, type UserRole } from '@/contexts/auth-context';

interface RouteGuardProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
  requireAuth?: boolean;
}

/**
 * Componente para proteger rutas según autenticación y rol del usuario
 * 
 * @param children - Contenido a mostrar si el usuario tiene acceso
 * @param requiredRole - Rol requerido para acceder (opcional)
 * @param requireAuth - Si se requiere autenticación (por defecto true)
 * 
 * Ejemplos:
 * - <RouteGuard> solo requiere autenticación
 * - <RouteGuard requiredRole="tourist"> requiere ser turista
 * - <RouteGuard requiredRole="establishment"> requiere ser establecimiento
 */
export function RouteGuard({ 
  children, 
  requiredRole,
  requireAuth = true,
}: RouteGuardProps) {
  const { isLoggedIn, user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    // Verificar si requiere autenticación
    if (requireAuth && !isLoggedIn) {
      router.push('/auth/login');
      return;
    }

    // Verificar si requiere un rol específico
    if (requiredRole && user?.role !== requiredRole) {
      // Redirigir según el rol del usuario
      if (!isLoggedIn) {
        router.push('/auth/login');
      } else if (user?.role === 'tourist') {
        router.push('/tourist/bookings');
      } else if (user?.role === 'establishment') {
        router.push('/establishment/reservations');
      } else {
        router.push('/');
      }
    }
  }, [isLoggedIn, user, loading, requireAuth, requiredRole, router]);

  // Mostrar loading mientras se verifica la autenticación
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  // No mostrar contenido si no cumple los requisitos
  if (requireAuth && !isLoggedIn) {
    return null;
  }

  if (requiredRole && user?.role !== requiredRole) {
    return null;
  }

  return <>{children}</>;
}
