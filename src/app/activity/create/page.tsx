'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ActivityForm from '@/components/activities/activity-form';

export default function CreateActivityPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Verificar si hay un token guardado (simulando autenticación)
    const storedToken = localStorage.getItem('access_token');

    if (!storedToken) {
      // Si no hay token, redirigir al login
      router.push('/auth/login?redirect=/activity/create');
      return;
    }

    setToken(storedToken);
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
