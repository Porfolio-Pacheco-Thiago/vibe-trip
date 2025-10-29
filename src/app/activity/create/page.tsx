'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ActivityForm from '@/components/activities/activity-form';

export default function CreateActivityPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Verificar token desde múltiples fuentes: localStorage o cookie de sesión
    const getCookie = (name: string) => {
      if (typeof document === 'undefined') return null;
      const match = document.cookie.match(
        new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()\\[\\]\\\\\/\+^])/g, '\\$1') + '=([^;]*)')
      );
      return match ? decodeURIComponent(match[1]) : null;
    };

    const storedToken =
      typeof window !== 'undefined'
        ? localStorage.getItem('access_token')
        : null;

    // Compatibilidad: se han usado nombres de cookie distintos en el contexto
    const cookieToken = getCookie('vibetrip_token') || getCookie('access_token');

    const effectiveToken = storedToken || cookieToken;

    if (!effectiveToken) {
      router.push('/auth/login?redirect=/activity/create');
      return;
    }

    setToken(effectiveToken);
    setLoading(false);
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-lg text-muted-foreground">
          Verificando autenticación...
        </p>
      </div>
    );
  }

  if (!token) {
    return null;
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-extrabold text-primary mb-2">
            Crear Nueva Actividad
          </h1>
          <p className="text-lg text-muted-foreground">
            Completa el formulario para agregar una nueva actividad a VibeTrip
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
          <ActivityForm token={token} />
        </div>
      </div>
    </main>
  );
}
