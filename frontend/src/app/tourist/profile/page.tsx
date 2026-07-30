'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Mail,
  Phone,
  MapPin,
  Calendar,
  Edit2,
  Check,
  X,
  User,
  FileText,
  Gift,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import Link from 'next/link';
import { BackButton } from '@/components/shared';

// Mock data - replace with API call
const mockTouristData = {
  name: 'Juan',
  surname: 'Pérez',
  email: 'juan.perez@example.com',
  phone: '+54 11 1234-5678',
  birthDate: '1990-05-15',
  location: 'Buenos Aires, Argentina',
  about: 'Amante de la gastronomía y los viajes. Siempre buscando nuevas experiencias culturales y culinarias.',
};

const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

// Componente para mostrar un campo de datos
const DataField = ({ 
  icon: Icon, 
  label, 
  value, 
  empty = 'No definido',
}: { 
  icon: any, 
  label: string, 
  value?: string | null, 
  empty?: string,
}) => (
  <div className="flex items-start gap-3 p-4 rounded-lg border border-border/50 bg-card hover:border-primary/30 hover:shadow-sm transition-all">
    <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary mt-0.5">
      <Icon className="h-5 w-5" />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
        {label}
      </p>
      <p className={`text-base font-medium ${value ? 'text-foreground' : 'text-muted-foreground italic'}`}>
        {value || empty}
      </p>
    </div>
    {value ? (
      <Check className="h-4 w-4 text-green-500 flex-shrink-0 mt-1.5" />
    ) : (
      <X className="h-4 w-4 text-muted-foreground/40 flex-shrink-0 mt-1.5" />
    )}
  </div>
);

export default function TouristProfilePage() {
  const { user, refreshUserProfile } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Refrescar perfil al montar para obtener puntos actualizados
    refreshUserProfile();
  }, [refreshUserProfile]);

  if (!mounted) {
    return null;
  }

  // Usar datos del usuario real si están disponibles, sino usar mock
  const displayName = user?.first_name || user?.name || mockTouristData.name;
  const displaySurname = user?.last_name || user?.surname || mockTouristData.surname;
  const displayEmail = user?.email || mockTouristData.email;
  const displayPhone = user?.phone || mockTouristData.phone;
  const gamificationPoints = user?.gamification_points || 0;

  return (
    <RouteGuard requiredRole="tourist">
      <main className="min-h-screen bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <BackButton />
          
          {/* Header */}
          <div className="mb-8 mt-6 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
                  Mi Perfil
                </h1>
                {renderMockBadge()}
              </div>
              <p className="text-gray-600 dark:text-gray-400">
                Información personal y detalles de tu cuenta
              </p>
            </div>
            <Link href="/tourist/profile/edit">
              <Button className="gap-2">
                <Edit2 className="h-4 w-4" />
                Editar Perfil
              </Button>
            </Link>
          </div>

          {/* Profile Information */}
          <div className="space-y-6">
            {/* Personal Information Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-primary" />
                  <CardTitle>Información Personal</CardTitle>
                  {renderMockBadge()}
                </div>
                <CardDescription>
                  Tus datos personales y de contacto
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <DataField
                  icon={User}
                  label="Nombre"
                  value={displayName}
                />
                <DataField
                  icon={User}
                  label="Apellido"
                  value={displaySurname}
                />
                <DataField
                  icon={Mail}
                  label="Email"
                  value={displayEmail}
                />
                <DataField
                  icon={Phone}
                  label="Teléfono de Contacto"
                  value={displayPhone}
                />
                <DataField
                  icon={Calendar}
                  label="Fecha de Nacimiento"
                  value={mockTouristData.birthDate ? new Date(mockTouristData.birthDate).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  }) : null}
                />
                <DataField
                  icon={MapPin}
                  label="Ubicación"
                  value={mockTouristData.location}
                />
              </CardContent>
            </Card>

            {/* Gamification Points Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Gift className="h-5 w-5 text-primary" />
                  <CardTitle>Puntos de Gamificación</CardTitle>
                </div>
                <CardDescription>
                  Tus puntos acumulados por reseñas y experiencias
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="p-6 rounded-lg border border-border/50 bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-950/20 dark:to-orange-950/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                        Puntos Totales
                      </p>
                      <p className="text-4xl font-bold text-primary">
                        {gamificationPoints.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-4 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-lg">
                      <Gift className="w-8 h-8 text-white" />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mt-4">
                    Canjea tus puntos por descuentos y beneficios exclusivos
                  </p>
                  <Link href="/tourist/benefits">
                    <Button variant="outline" className="mt-4">
                      Ver Beneficios
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* About Section */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  <CardTitle>Sobre Ti</CardTitle>
                  {renderMockBadge()}
                </div>
                <CardDescription>
                  Cuéntanos un poco sobre ti y tus intereses
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="p-4 rounded-lg border border-border/50 bg-card">
                  <p className="text-foreground">
                    {mockTouristData.about || (
                      <span className="text-muted-foreground italic">
                        No has agregado una descripción aún
                      </span>
                    )}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </RouteGuard>
  );
}
