'use client';

import { useCallback, useEffect, useState } from 'react';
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
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { CircleAlert } from 'lucide-react';
import {
  Store,
  Mail,
  Phone,
  MapPin,
  Globe,
  Edit2,
  Users,
  TrendingUp,
} from 'lucide-react';
import {
  establishmentService,
  type EstablishmentAttributes,
} from '@/services/establishmentService';
import { useAuth } from '@/contexts/auth-context';

const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

interface EstablishmentProfile {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  website?: string;
  description?: string;
  socialLinks?: string[];
  since: string;
  totalActivities: number;
  totalReviews: number;
  averageRating: number;
}

const INITIAL_PROFILE: EstablishmentProfile = { // 🏷️ MAQUETADO
  name: 'Tours Aventura Madrid',
  email: 'info@touraventura.com',
  phone: '+34 91 234 5678',
  address: 'Calle Mayor, 100 - 28001 Madrid',
  website: 'www.touraventura.com',
  description: 'Especialistas en tours guiados por Madrid con mas de 10 anos de experiencia',
  socialLinks: ['instagram.com/touraventura', 'facebook.com/touraventura'],
  since: '2014-03-15',
  totalActivities: 8, // 🏷️ MAQUETADO
  totalReviews: 156, // 🏷️ MAQUETADO
  averageRating: 4.8, // 🏷️ MAQUETADO
};

function normalizeSocialLinks(links?: string[]): string[] {
  if (!links || links.length === 0) {
    return [''];
  }
  const sanitized = links.map((link) => link.trim()).filter((link) => link.length > 0);
  return sanitized.length > 0 ? sanitized : [''];
}

export default function EstablishmentProfilePage() {
  const { token } = useAuth();
  const router = useRouter();
  const [establishmentId, setEstablishmentId] = useState<number | null>(null);
  const [profile, setProfile] = useState<EstablishmentProfile>(INITIAL_PROFILE);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isMockData, setIsMockData] = useState<boolean>(true);

  const loadProfile = useCallback(async () => {
    if (!token) {
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const currentUser = await establishmentService.getCurrentUser(token);
      if (currentUser.role !== 'establishment') {
        throw new Error('El usuario autenticado no es un establecimiento.');
      }

      const establishment = await establishmentService.getEstablishment(currentUser.id, token);
      setEstablishmentId(establishment.id ?? currentUser.id);

      const sanitizedProfile: EstablishmentProfile = {
        ...INITIAL_PROFILE,
        name: (establishment.name ?? currentUser.name ?? '').trim(),
        email: establishment.email ?? currentUser.email ?? '',
        phone: establishment.contact_phone ?? establishment.phone ?? '',
        address: establishment.address ?? '',
        website: establishment.website ?? '',
        description: establishment.description ?? '',
        socialLinks: establishment.social_networks ?? [],
      };

      setProfile(sanitizedProfile);
      // Si logramos cargar datos reales desde el backend, marcamos como no-maquetado
      setIsMockData(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar la informacion del establecimiento.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      return;
    }
    loadProfile();
  }, [token, loadProfile]);

  const handleRetry = () => {
    if (!token) {
      return;
    }
    loadProfile();
  };

  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        {loading ? (
          <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-center">
            <LoadingSpinner size="lg" color="#30CFCF" showText text="Cargando información del establecimiento..." />
          </div>
        ) : loadError ? (
          <div className="mb-6">
            <Alert variant="destructive" appearance="light" close={true} onClose={() => setLoadError(null)}>
              <AlertIcon>
                <CircleAlert />
              </AlertIcon>
              <AlertContent>
                <AlertTitle>Error al cargar el perfil</AlertTitle>
                <p className="text-sm mt-1">{loadError}</p>
              </AlertContent>
            </Alert>
            <div className="flex justify-center mt-4">
              <Button onClick={handleRetry}>Reintentar</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-4 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
              <span className="uppercase tracking-wider">maquetado</span> todavia muestran datos de ejemplo hasta conectar la API.
            </div>
            <div className="mb-8">
              <h1 className="text-3xl font-bold tracking-tight mb-2">Mi Establecimiento</h1>
              <p className="text-muted-foreground">
                Gestiona la informacion de tu establecimiento y tus actividades
              </p>
            </div>
            <Tabs defaultValue="info" className="space-y-6">
              <TabsList>
                <TabsTrigger value="info">Informacion</TabsTrigger>
                <TabsTrigger value="analytics">Analitica</TabsTrigger>
              </TabsList>
              <TabsContent value="info" className="space-y-6">
                <Card className="relative">
                  {isMockData && (
                    <div className="absolute top-4 right-4 z-10">{renderMockBadge()}</div>
                  )}
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Datos del Establecimiento</CardTitle>
                      <Button onClick={() => router.push('/establishment/profile/edit')} variant="outline" size="sm" className="gap-2">
                        <Edit2 className="h-4 w-4" />
                        Editar
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <Store className="h-5 w-5 text-primary mt-1" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">Nombre</p>
                          <p className="text-lg font-semibold">
                            {profile.name || 'Sin nombre definido'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Mail className="h-5 w-5 text-primary mt-1" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">Email</p>
                          <p className="font-medium">{profile.email}</p>
                        </div>
                      </div>
                      {profile.phone && (
                        <div className="flex items-start gap-3">
                          <Phone className="h-5 w-5 text-primary mt-1" />
                          <div className="flex-1">
                            <p className="text-sm text-muted-foreground">Telefono</p>
                            <p className="font-medium">{profile.phone}</p>
                          </div>
                        </div>
                      )}
                      {profile.address && (
                        <div className="flex items-start gap-3">
                          <MapPin className="h-5 w-5 text-primary mt-1" />
                          <div className="flex-1">
                            <p className="text-sm text-muted-foreground">Direccion</p>
                            <p className="font-medium">{profile.address}</p>
                          </div>
                        </div>
                      )}
                      {profile.website && (
                        <div className="flex items-start gap-3">
                          <Globe className="h-5 w-5 text-primary mt-1" />
                          <div className="flex-1">
                            <p className="text-sm text-muted-foreground">Sitio web</p>
                            <a
                              href={`https://${profile.website}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-primary hover:underline"
                            >
                              {profile.website}
                            </a>
                          </div>
                        </div>
                      )}
                      {profile.socialLinks && profile.socialLinks.length > 0 && (
                        <div className="flex items-start gap-3">
                          <Globe className="h-5 w-5 text-primary mt-1" />
                          <div className="flex-1">
                            <p className="text-sm text-muted-foreground">Redes sociales</p>
                            <div className="flex flex-col gap-1">
                              {profile.socialLinks.map((link, index) => {
                                const href = link.startsWith('http') ? link : `https://${link}`;
                                return (
                                  <a
                                    key={`social-display-${index}`}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-primary hover:underline"
                                  >
                                    {link}
                                  </a>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                      {profile.description && (
                        <div className="pt-2">
                          <p className="text-sm text-muted-foreground mb-2">Descripcion</p>
                          <p className="text-sm">{profile.description}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="analytics" className="space-y-6">
                <div className="grid gap-4 md:grid-cols-3">
                  <Card className="relative">
                    <div className="absolute top-2 right-2 z-10">{renderMockBadge()}</div>
                    <CardHeader className="pb-2">
                      <CardDescription>Miembro desde</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold">
                        {profile.since ? new Date(profile.since).getFullYear() : '-'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {profile.since
                          ? new Date(profile.since).toLocaleDateString('es-ES', {
                              month: 'long',
                              day: 'numeric',
                            })
                          : 'Sin informacion'}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="relative">
                    <div className="absolute top-2 right-2 z-10">{renderMockBadge()}</div>
                    <CardHeader className="pb-2">
                      <CardDescription className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4" />
                        Actividades
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold">{profile.totalActivities}</p>
                      <p className="text-xs text-muted-foreground mt-1">Publicadas</p>
                    </CardContent>
                  </Card>

                  <Card className="relative">
                    <div className="absolute top-2 right-2 z-10">{renderMockBadge()}</div>
                    <CardHeader className="pb-2">
                      <CardDescription className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        Resenas
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold">{profile.totalReviews}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Promedio: {profile.averageRating} / 5
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </RouteGuard>
  );
}
