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
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Store,
  Mail,
  Phone,
  MapPin,
  Globe,
  Edit2,
  Users,
  TrendingUp,
  Clock,
  Image as ImageIcon,
  Video,
  Facebook,
  Instagram,
  Twitter,
  Building2,
} from 'lucide-react';
import {
  establishmentService,
  type EstablishmentAttributes,
} from '@/services/establishmentService';
import { establishmentMediaService } from '@/services/establishmentMediaService';
import { useAuth } from '@/contexts/auth-context';
import Image from 'next/image';
import ReadOnlyMap from '@/components/business/read-only-map';

const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

interface SocialMedia {
  facebook?: string;
  instagram?: string;
  twitter?: string;
}

interface HorarioBloque {
  dias: string[];
  inicio: string;
  fin: string;
}

interface EstablishmentProfile {
  name: string;
  email: string;
  type?: string;
  phone?: string;
  address?: string;
  website?: string;
  description?: string;
  socialMedia: SocialMedia;
  coordinates?: { lat: number; lng: number };
  horarios: HorarioBloque[];
  photos: string[];
  videos: string[];
  since: string;
  totalActivities: number;
  totalReviews: number;
  averageRating: number;
}

const INITIAL_PROFILE: EstablishmentProfile = {
  name: 'Tours Aventura Madrid',
  email: 'info@touraventura.com',
  type: 'Actividad',
  phone: '+34 91 234 5678',
  address: 'Calle Mayor, 100 - 28001 Madrid',
  website: 'https://www.touraventura.com',
  description: 'Especialistas en tours guiados por Madrid con mas de 10 anos de experiencia',
  socialMedia: {
    facebook: 'https://facebook.com/touraventura',
    instagram: 'https://instagram.com/touraventura',
    twitter: 'https://twitter.com/touraventura',
  },
  coordinates: { lat: 40.4168, lng: -3.7038 }, // Madrid, España
  horarios: [
    { dias: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'], inicio: '09:00', fin: '18:00' },
    { dias: ['Sábado'], inicio: '10:00', fin: '14:00' },
  ],
  photos: [],
  videos: [],
  since: '2014-03-15',
  totalActivities: 8,
  totalReviews: 156,
  averageRating: 4.8,
};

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
      const estId = establishment.id ?? currentUser.id;
      setEstablishmentId(estId);

      // Mapear social_networks array a objeto { facebook, instagram, twitter }
      let socialMedia: SocialMedia = { facebook: '', instagram: '', twitter: '' };
      if (Array.isArray(establishment.social_networks)) {
        establishment.social_networks.forEach((url: string) => {
          if (typeof url === 'string') {
            if (url.includes('facebook.com')) socialMedia.facebook = url;
            else if (url.includes('instagram.com')) socialMedia.instagram = url;
            else if (url.includes('twitter.com')) socialMedia.twitter = url;
          }
        });
      }

      // Cargar horarios
      let horarios: HorarioBloque[] = [];
      try {
        const horariosData = await establishmentService.getOpeningHours(estId);
        const diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
        const diasMap = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
        const bloques: { [key: string]: { dias: string[], inicio: string, fin: string } } = {};
        
        diasMap.forEach((dia, idx) => {
          const openKey = `${dia}_open_hour` as keyof typeof horariosData;
          const closeKey = `${dia}_close_hour` as keyof typeof horariosData;
          const open = horariosData[openKey];
          const close = horariosData[closeKey];
          if (open && close && typeof open === 'string' && typeof close === 'string') {
            const inicio = open.length >= 5 ? open.slice(0,5) : '';
            const fin = close.length >= 5 ? close.slice(0,5) : '';
            const key = `${inicio}-${fin}`;
            if (!bloques[key]) {
              bloques[key] = { dias: [diasSemana[idx]], inicio, fin };
            } else {
              bloques[key].dias.push(diasSemana[idx]);
            }
          }
        });
        horarios = Object.values(bloques);
      } catch (e) {
        console.error('Error al cargar horarios:', e);
      }

      // Cargar imágenes
      let photos: string[] = [];
      try {
        const imagesList = await establishmentMediaService.getImages(estId);
        photos = imagesList.map(img => 
          establishmentMediaService.getImageFileUrl(estId, img.id)
        );
      } catch (e) {
        console.error('Error al cargar imágenes:', e);
      }

      // Cargar videos
      let videos: string[] = [];
      try {
        const videosList = await establishmentMediaService.getVideos(estId);
        videos = videosList.map(vid => 
          establishmentMediaService.getVideoFileUrl(estId, vid.id)
        );
      } catch (e) {
        console.error('Error al cargar videos:', e);
      }

      const sanitizedProfile: EstablishmentProfile = {
        ...INITIAL_PROFILE,
        name: (establishment.name ?? currentUser.name ?? '').trim(),
        email: establishment.email ?? currentUser.email ?? '',
        type: establishment.type ?? '',
        phone: establishment.contact_phone ?? establishment.phone ?? '',
        address: establishment.formatted_address ?? establishment.address ?? '',
        website: establishment.website ?? '',
        description: establishment.description ?? '',
        socialMedia,
        coordinates: (typeof establishment.latitude === 'number' && typeof establishment.longitude === 'number')
          ? { lat: establishment.latitude, lng: establishment.longitude }
          : undefined,
        horarios,
        photos,
        videos,
      };

      setProfile(sanitizedProfile);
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
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
            <p className="text-sm text-muted-foreground">
              Cargando informacion del establecimiento...
            </p>
          </div>
        ) : loadError ? (
          <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-center">
            <p className="max-w-md text-sm text-muted-foreground">{loadError}</p>
            <Button onClick={handleRetry}>Reintentar</Button>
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
                {/* Información Básica */}
                <Card className="relative">
                  {isMockData && (
                    <div className="absolute top-4 right-4 z-10">{renderMockBadge()}</div>
                  )}
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Información Básica</CardTitle>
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
                      
                      {profile.type && (
                        <div className="flex items-start gap-3">
                          <Building2 className="h-5 w-5 text-primary mt-1" />
                          <div className="flex-1">
                            <p className="text-sm text-muted-foreground">Tipo de establecimiento</p>
                            <Badge variant="secondary" className="mt-1">
                              {profile.type}
                            </Badge>
                          </div>
                        </div>
                      )}

                      {profile.description && (
                        <div className="pt-2">
                          <p className="text-sm text-muted-foreground mb-2">Descripción</p>
                          <p className="text-sm leading-relaxed">{profile.description}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Contacto */}
                <Card>
                  <CardHeader>
                    <CardTitle>Datos de Contacto</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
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
                          <p className="text-sm text-muted-foreground">Teléfono</p>
                          <p className="font-medium">{profile.phone}</p>
                        </div>
                      </div>
                    )}
                    {profile.website && (
                      <div className="flex items-start gap-3">
                        <Globe className="h-5 w-5 text-primary mt-1" />
                        <div className="flex-1">
                          <p className="text-sm text-muted-foreground">Sitio web</p>
                          <a
                            href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            {profile.website}
                          </a>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Redes Sociales */}
                {(profile.socialMedia.facebook || profile.socialMedia.instagram || profile.socialMedia.twitter) && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Redes Sociales</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {profile.socialMedia.facebook && (
                          <a
                            href={profile.socialMedia.facebook.startsWith('http') ? profile.socialMedia.facebook : `https://${profile.socialMedia.facebook}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-accent transition-colors group"
                          >
                            <Facebook className="h-6 w-6 text-[#1877F2] flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-muted-foreground">Facebook</p>
                              <p className="text-sm font-medium truncate group-hover:text-primary">
                                {profile.socialMedia.facebook.replace(/^https?:\/\/(www\.)?/, '')}
                              </p>
                            </div>
                          </a>
                        )}
                        {profile.socialMedia.instagram && (
                          <a
                            href={profile.socialMedia.instagram.startsWith('http') ? profile.socialMedia.instagram : `https://${profile.socialMedia.instagram}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-accent transition-colors group"
                          >
                            <Instagram className="h-6 w-6 text-[#E4405F] flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-muted-foreground">Instagram</p>
                              <p className="text-sm font-medium truncate group-hover:text-primary">
                                {profile.socialMedia.instagram.replace(/^https?:\/\/(www\.)?/, '')}
                              </p>
                            </div>
                          </a>
                        )}
                        {profile.socialMedia.twitter && (
                          <a
                            href={profile.socialMedia.twitter.startsWith('http') ? profile.socialMedia.twitter : `https://${profile.socialMedia.twitter}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-accent transition-colors group"
                          >
                            <Twitter className="h-6 w-6 text-[#1DA1F2] flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-muted-foreground">Twitter</p>
                              <p className="text-sm font-medium truncate group-hover:text-primary">
                                {profile.socialMedia.twitter.replace(/^https?:\/\/(www\.)?/, '')}
                              </p>
                            </div>
                          </a>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Ubicación */}
                {(profile.address || profile.coordinates) && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <MapPin className="h-5 w-5" />
                        Ubicación
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {profile.address && (
                        <div className="flex items-start gap-3">
                          <MapPin className="h-5 w-5 text-primary mt-1" />
                          <div className="flex-1">
                            <p className="text-sm text-muted-foreground">Dirección</p>
                            <p className="font-medium">{profile.address}</p>
                          </div>
                        </div>
                      )}
                      {profile.coordinates && profile.coordinates.lat !== 0 && profile.coordinates.lng !== 0 && (
                        <div className="mt-4">
                          <ReadOnlyMap 
                            coordinates={profile.coordinates}
                            address={profile.address}
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Horarios */}
                {profile.horarios.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        Horarios de Atención
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {profile.horarios.map((horario, idx) => (
                          <div key={idx} className="flex justify-between items-start py-2 border-b last:border-0">
                            <div className="flex-1">
                              <p className="font-medium text-sm">
                                {horario.dias.join(', ')}
                              </p>
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {horario.inicio} - {horario.fin}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Galería de Fotos */}
                {profile.photos.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <ImageIcon className="h-5 w-5" />
                        Galería de Fotos ({profile.photos.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {profile.photos.map((photo, idx) => (
                          <div key={idx} className="relative aspect-square rounded-lg overflow-hidden bg-muted">
                            <Image
                              src={photo}
                              alt={`Foto ${idx + 1}`}
                              fill
                              className="object-cover hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Galería de Videos */}
                {profile.videos.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Video className="h-5 w-5" />
                        Videos ({profile.videos.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {profile.videos.map((video, idx) => (
                          <div key={idx} className="relative aspect-video rounded-lg overflow-hidden bg-muted">
                            <video
                              src={video}
                              controls
                              className="w-full h-full object-cover"
                            >
                              Tu navegador no soporta el elemento de video.
                            </video>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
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
