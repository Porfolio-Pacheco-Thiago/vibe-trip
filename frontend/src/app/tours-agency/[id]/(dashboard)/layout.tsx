'use client';

import { useAuth } from '@/contexts/auth-context';
import { useParams, useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Calendar,
  Star,
  ArrowLeft,
  Eye,
  UserCircle,
  Plus,
} from 'lucide-react';
import { PageLoading } from '@/components/shared/loading-wrappers';
import { Button } from '@/components/ui/button';
import { establishmentService } from '@/services/establishmentService';

export default function ToursAgencyDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const establishmentId = Number(params.id);
  const { user, isLoggedIn, loading, token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [establishmentName, setEstablishmentName] = useState<string>('');

  const isCompanyUser = user?.role === 'company';

  useEffect(() => {
    setMounted(true);
    if (!loading && !isLoggedIn) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, loading, router]);

  // Fetch establishment name
  useEffect(() => {
    const fetchEstablishmentName = async () => {
      if (token && establishmentId) {
        try {
          const toursAgency = await establishmentService.getToursAgency(establishmentId, token);
          setEstablishmentName(toursAgency.title || 'Agencia de Tours');
        } catch (error) {
          console.error('Error fetching establishment name:', error);
          setEstablishmentName('Agencia de Tours');
        }
      }
    };
    fetchEstablishmentName();
  }, [token, establishmentId]);

  if (!mounted || loading) {
    return <PageLoading />;
  }

  if (!isLoggedIn) {
    return null;
  }

  return (
    <main className="min-h-screen bg-background">
      {/* Header - Only show user menu for company users */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {!isCompanyUser && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.back()}
                  className="gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Volver
                </Button>
              )}
              <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                  Panel de Agencia de Tours
                </h1>
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  {isCompanyUser ? (
                    <>
                      Bienvenido,{' '}
                      <span className="font-semibold">
                        {establishmentName || 'Agencia de Tours'}
                      </span>
                    </>
                  ) : (
                    <>Vista del establecimiento</>
                  )}
                </p>
              </div>
            </div>
            {isCompanyUser && (
              <div className="flex items-center gap-3">
                <Link href={`/tours-agency/${establishmentId}`}>
                  <Button variant="outline" className="gap-2">
                    <Eye className="w-4 h-4" />
                    Ver Perfil Público
                  </Button>
                </Link>
                <Link href={`/tours-agency/${establishmentId}/profile`}>
                  <Button 
                    variant="outline" 
                    className="gap-2 group relative"
                    title="Ver y editar nombre, descripción, contacto, ubicación y fotos"
                  >
                    <UserCircle className="w-4 h-4" />
                    Datos del Establecimiento
                    {/* Tooltip on hover */}
                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-3 py-2 bg-gray-900 dark:bg-gray-800 text-white text-xs rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap pointer-events-none shadow-lg">
                      Editá nombre, descripción, contacto, ubicación y fotos
                    </span>
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Navigation Tabs - Only for company users */}
          {isCompanyUser && (
            <div className="flex gap-2 mt-4 border-t border-gray-200 dark:border-gray-700 pt-4">
              <Link href={`/tours-agency/${establishmentId}/dashboard`}>
                <Button 
                  variant={pathname?.includes('/dashboard') ? 'default' : 'outline'} 
                  className="gap-2"
                >
                  <TrendingUp className="w-4 h-4" />
                  Dashboard
                </Button>
              </Link>
              <Link href={`/tours-agency/${establishmentId}/reservations`}>
                <Button 
                  variant={pathname?.includes('/reservations') ? 'default' : 'outline'} 
                  className="gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  Reservaciones
                </Button>
              </Link>
              <Link href={`/tours-agency/${establishmentId}/reviews`}>
                <Button 
                  variant={pathname?.includes('/reviews') ? 'default' : 'outline'} 
                  className="gap-2"
                >
                  <Star className="w-4 h-4" />
                  Reseñas
                </Button>
              </Link>
              <Link href={`/tours-agency/${establishmentId}/statistics`}>
                <Button 
                  variant={pathname?.includes('/statistics') ? 'default' : 'outline'} 
                  className="gap-2"
                >
                  <TrendingUp className="w-4 h-4" />
                  Estadísticas
                </Button>
              </Link>
              <Link href={`/tours-agency/${establishmentId}/tours`}>
                <Button 
                  variant={pathname?.endsWith('/tours') ? 'default' : 'outline'} 
                  className="gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Gestionar Tours
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      {children}
    </main>
  );
}
