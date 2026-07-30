'use client';

import { useAuth } from '@/contexts/auth-context';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Calendar,
  ArrowLeft,
  UserCircle,
} from 'lucide-react';
import { PageLoading } from '@/components/shared/loading-wrappers';
import { Button } from '@/components/ui/button';

export default function TouristDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoggedIn, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!loading && (!isLoggedIn || user?.role !== 'tourist')) {
      router.push('/auth/login');
    }
  }, [isLoggedIn, user, loading, router]);

  if (!mounted || loading) {
    return <PageLoading />;
  }

  if (!isLoggedIn || user?.role !== 'tourist') {
    return null;
  }

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                  Panel de Turista
                </h1>
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  Bienvenido,{' '}
                  <span className="font-semibold">
                    {user?.email || 'Usuario'}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/tourist/profile">
                <Button 
                  variant="outline" 
                  className="gap-2 group relative"
                  title="Ver y editar tu perfil de turista"
                >
                  <UserCircle className="w-4 h-4" />
                  Datos del Turista
                  {/* Tooltip on hover */}
                  <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-3 py-2 bg-gray-900 dark:bg-gray-800 text-white text-xs rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap pointer-events-none shadow-lg">
                    Editá tu perfil y datos personales
                  </span>
                </Button>
              </Link>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex gap-2 mt-4 border-t border-gray-200 dark:border-gray-700 pt-4">
            <Link href="/tourist/dashboard">
              <Button 
                variant={pathname?.includes('/dashboard') ? 'default' : 'outline'} 
                className="gap-2"
              >
                <TrendingUp className="w-4 h-4" />
                Dashboard
              </Button>
            </Link>
            <Link href="/tourist/reservations">
              <Button 
                variant={pathname?.includes('/reservations') ? 'default' : 'outline'} 
                className="gap-2"
              >
                <Calendar className="w-4 h-4" />
                Reservaciones
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {children}
    </main>
  );
}
