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
import { Alert, AlertIcon, AlertTitle, AlertContent } from '@/components/ui/alert-1';
import { 
  CircleAlert, 
  Clock, 
  Calendar, 
  Building2, 
  FileText, 
  Instagram, 
  Facebook, 
  Twitter, 
  Linkedin, 
  Youtube,
  Info,
  Check,
  X
} from 'lucide-react';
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
  type EstablishmentOut,
  type OpeningHoursOut,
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

// Helper para formatear horarios
const formatSchedule = (openingHours: OpeningHoursOut | null) => {
  if (!openingHours) return null;
  
  const days = [
    { name: 'Lunes', open: openingHours.monday_open_hour, close: openingHours.monday_close_hour },
    { name: 'Martes', open: openingHours.tuesday_open_hour, close: openingHours.tuesday_close_hour },
    { name: 'Miércoles', open: openingHours.wednesday_open_hour, close: openingHours.wednesday_close_hour },
    { name: 'Jueves', open: openingHours.thursday_open_hour, close: openingHours.thursday_close_hour },
    { name: 'Viernes', open: openingHours.friday_open_hour, close: openingHours.friday_close_hour },
    { name: 'Sábado', open: openingHours.saturday_open_hour, close: openingHours.saturday_close_hour },
    { name: 'Domingo', open: openingHours.sunday_open_hour, close: openingHours.sunday_close_hour },
  ];
  
  return days;
};

// Componente para mostrar un campo de datos
const DataField = ({ 
  icon: Icon, 
  label, 
  value, 
  empty = 'No definido',
  href,
  isMultiline = false
}: { 
  icon: any, 
  label: string, 
  value?: string | null, 
  empty?: string,
  href?: string,
  isMultiline?: boolean
}) => (
  <div className="group">
    <div className="flex items-start gap-3 p-4 rounded-lg border border-border/50 bg-card hover:border-primary/30 hover:shadow-sm transition-all">
      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary mt-0.5">
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
          {label}
        </p>
        {href && value ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-base font-medium text-primary hover:underline break-all"
          >
            {value}
          </a>
        ) : (
          <p className={`text-base font-medium ${value ? 'text-foreground' : 'text-muted-foreground italic'} ${isMultiline ? '' : 'truncate'}`}>
            {value || empty}
          </p>
        )}
      </div>
      {value ? (
        <Check className="h-4 w-4 text-green-500 flex-shrink-0 mt-1.5" />
      ) : (
        <X className="h-4 w-4 text-muted-foreground/40 flex-shrink-0 mt-1.5" />
      )}
    </div>
  </div>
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

// Helper para obtener el ícono de red social según la URL
const getSocialIcon = (url: string) => {
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.includes('instagram')) return <Instagram className="h-4 w-4" />;
  if (lowerUrl.includes('facebook')) return <Facebook className="h-4 w-4" />;
  if (lowerUrl.includes('twitter') || lowerUrl.includes('x.com')) return <Twitter className="h-4 w-4" />;
  if (lowerUrl.includes('linkedin')) return <Linkedin className="h-4 w-4" />;
  if (lowerUrl.includes('youtube')) return <Youtube className="h-4 w-4" />;
  return <Globe className="h-4 w-4" />;
};

export default function EstablishmentProfilePage() {
  const { token } = useAuth();
  const router = useRouter();
  const [establishmentId, setEstablishmentId] = useState<number | null>(null);
  const [profile, setProfile] = useState<EstablishmentProfile>(INITIAL_PROFILE as EstablishmentProfile);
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

      const establishment = currentUser;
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
          : 'No se pudo cargar la información del establecimiento.';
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
      <div className="min-h-screen bg-background">
        <div className="container mx-auto py-8 px-4 max-w-6xl">
          {loading ? (
            <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-center">
              <LoadingSpinner size="lg" color="#30CFCF" showText text="Cargando información..." />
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
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <DataField 
                        icon={Store} 
                        label="Nombre del Establecimiento" 
                        value={profile.name} 
                      />
                      <DataField 
                        icon={Building2} 
                        label="Tipo de Establecimiento" 
                        value={profile.type === 'tour-operator' ? 'Operador Turístico' : 
                               profile.type === 'restaurant' ? 'Restaurante' :
                               profile.type === 'hotel' ? 'Hotel' :
                               profile.type || null}
                      />
                      <DataField 
                        icon={Hash} 
                        label="ID del Establecimiento" 
                        value={establishmentId?.toString()} 
                      />
                      <DataField 
                        icon={Hash} 
                        label="Place ID (Google)" 
                        value={profile.place_id} 
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Descripción - Card simple con borde colorido */}
                {profile.description && (
                  <Card className="border-l-4 border-l-blue-500 shadow-md">
                    <CardHeader className="bg-blue-50/50 dark:bg-blue-950/10">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                          <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <CardTitle>Descripción</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="p-4 rounded-lg border border-border/50 bg-card/50 backdrop-blur-sm">
                        <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                          {profile.description}
                        </p>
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

                {/* Grid de 2 columnas para Fotos y Videos */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Fotos */}
                  <Card className="border-2 hover:shadow-lg transition-shadow">
                    <CardHeader className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border-b">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-md">
                          <ImageIcon className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle>Fotos</CardTitle>
                          <CardDescription>Galería de imágenes</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {profile.photos && profile.photos.length > 0 ? (
                        <div className="grid grid-cols-2 gap-3">
                          {profile.photos.map((photo: any, index: number) => (
                            <div 
                              key={`photo-${index}`}
                              className="relative aspect-video rounded-lg overflow-hidden border border-border/50 bg-muted group cursor-pointer hover:shadow-md transition-all"
                            >
                              <img 
                                src={photo.url || photo} 
                                alt={`Foto ${index + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center py-8 px-4 rounded-lg border border-dashed border-border/50 bg-muted/30">
                          <ImageIcon className="h-12 w-12 text-muted-foreground/30 mb-3" />
                          <p className="text-muted-foreground italic text-sm text-center">No hay fotos cargadas</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Videos */}
                  <Card className="border-2 hover:shadow-lg transition-shadow">
                    <CardHeader className="bg-gradient-to-r from-rose-50 to-red-50 dark:from-rose-950/20 dark:to-red-950/20 border-b">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-rose-500 to-red-500 flex items-center justify-center shadow-md">
                          <Video className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle>Videos</CardTitle>
                          <CardDescription>Contenido multimedia</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {profile.videos && profile.videos.length > 0 ? (
                        <div className="space-y-3">
                          {profile.videos.map((video: any, index: number) => (
                            <div 
                              key={`video-${index}`}
                              className="relative aspect-video rounded-lg overflow-hidden border border-border/50 bg-black group"
                            >
                              <video 
                                src={video.url || video}
                                controls
                                className="w-full h-full object-cover"
                              >
                                Tu navegador no soporta el elemento de video.
                              </video>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center py-8 px-4 rounded-lg border border-dashed border-border/50 bg-muted/30">
                          <Video className="h-12 w-12 text-muted-foreground/30 mb-3" />
                          <p className="text-muted-foreground italic text-sm text-center">No hay videos cargados</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Horarios de Atención - Card destacado al final */}
                <Card className="border-2 border-green-200/50 dark:border-green-900/30 shadow-lg">
                  <CardHeader className="bg-gradient-to-r from-green-50 via-emerald-50 to-teal-50 dark:from-green-950/20 dark:via-emerald-950/20 dark:to-teal-950/20 border-b">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 via-emerald-500 to-teal-500 flex items-center justify-center shadow-lg">
                        <Clock className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-xl">Horarios de Atención</CardTitle>
                        <CardDescription>Horarios de apertura y cierre por día</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6">
                    {profile.openingHours ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {formatSchedule(profile.openingHours)?.map((day) => (
                          <div
                            key={day.name}
                            className="flex items-center justify-between p-4 rounded-lg border border-border/50 bg-gradient-to-r from-card to-card/50 hover:from-green-50/50 hover:to-emerald-50/50 dark:hover:from-green-950/10 dark:hover:to-emerald-950/10 transition-all"
                          >
                            <div className="flex items-center gap-3">
                              <Calendar className="h-5 w-5 text-primary" />
                              <span className="font-semibold text-foreground min-w-[100px]">
                                {day.name}
                              </span>
                            </div>
                            <div className="text-right">
                              {day.open && day.close ? (
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline" className="bg-green-100 dark:bg-green-950/30 border-green-300 dark:border-green-800 font-mono text-green-700 dark:text-green-300">
                                    {day.open.substring(0, 5)} - {day.close.substring(0, 5)}
                                  </Badge>
                                  <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <Badge variant="secondary" className="bg-gray-100 dark:bg-gray-800">
                                    Cerrado
                                  </Badge>
                                  <X className="h-4 w-4 text-muted-foreground/40 flex-shrink-0" />
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 p-4 rounded-lg border border-dashed border-border/50 bg-muted/30">
                        <X className="h-4 w-4 text-muted-foreground/40 flex-shrink-0" />
                        <p className="text-muted-foreground italic">No hay horarios configurados</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </RouteGuard>
  );
}