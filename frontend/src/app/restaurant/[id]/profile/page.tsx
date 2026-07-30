'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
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
  X,
  Store,
  Mail,
  Phone,
  MapPin,
  Globe,
  Edit2,
  Image as ImageIcon,
  Video,
  Hash,
  MapPinned,
  Users,
} from 'lucide-react';
import {
  establishmentService,
  type RestaurantOut,
  type EstablishmentAvailabilityOut,
} from '@/services/establishmentService';
import { establishmentMediaService } from '@/services/establishmentMediaService';
import { useAuth } from '@/contexts/auth-context';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { getEstablishmentRoute } from '@/lib/establishment-routes';

const ReadOnlyMap = dynamic(() => import('@/components/business/read-only-map'), { ssr: false });

// Helper para formatear horarios
const formatSchedule = (openingHours: EstablishmentAvailabilityOut | null) => {
  if (!openingHours) return null;
  
  // Helper to convert hour number (0-23) to "HH:mm" string
  const hourToTimeString = (hour: number | undefined): string | undefined => {
    if (typeof hour !== 'number') return undefined;
    return hour.toString().padStart(2, '0') + ':00';
  };
  
  const days = [
    { name: 'Lunes', open: hourToTimeString(openingHours.monday?.opening_hour), close: hourToTimeString(openingHours.monday?.closing_hour) },
    { name: 'Martes', open: hourToTimeString(openingHours.tuesday?.opening_hour), close: hourToTimeString(openingHours.tuesday?.closing_hour) },
    { name: 'Miércoles', open: hourToTimeString(openingHours.wednesday?.opening_hour), close: hourToTimeString(openingHours.wednesday?.closing_hour) },
    { name: 'Jueves', open: hourToTimeString(openingHours.thursday?.opening_hour), close: hourToTimeString(openingHours.thursday?.closing_hour) },
    { name: 'Viernes', open: hourToTimeString(openingHours.friday?.opening_hour), close: hourToTimeString(openingHours.friday?.closing_hour) },
    { name: 'Sábado', open: hourToTimeString(openingHours.saturday?.opening_hour), close: hourToTimeString(openingHours.saturday?.closing_hour) },
    { name: 'Domingo', open: hourToTimeString(openingHours.sunday?.opening_hour), close: hourToTimeString(openingHours.sunday?.closing_hour) },
  ];
  
  return days;
};

// Helper para obtener el ícono de red social según la URL
const getSocialIcon = (url: string) => {
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.includes('instagram')) return <Instagram className="h-5 w-5" />;
  if (lowerUrl.includes('facebook')) return <Facebook className="h-5 w-5" />;
  if (lowerUrl.includes('twitter') || lowerUrl.includes('x.com')) return <Twitter className="h-5 w-5" />;
  if (lowerUrl.includes('linkedin')) return <Linkedin className="h-5 w-5" />;
  if (lowerUrl.includes('youtube')) return <Youtube className="h-5 w-5" />;
  return <Globe className="h-5 w-5" />;
};

// Helper para parsear la dirección desde formatted_address
// Ejemplo: "2383, Avenida Santa Fe, Barrio Norte..." -> "Avenida Santa Fe 2383"
const parseStreetAddress = (formattedAddress?: string | null): string | null => {
  if (!formattedAddress) return null;
  
  const parts = formattedAddress.split(',').map(p => p.trim());
  
  // Verificar si tiene al menos 2 partes
  if (parts.length < 2) return parts[0] || null;
  
  const firstPart = parts[0];
  const secondPart = parts[1];
  
  // Detectar si la primera parte es solo un número
  const isNumberFirst = /^\d+$/.test(firstPart);
  
  if (isNumberFirst && secondPart) {
    // Invertir: "número, calle" -> "calle número"
    return `${secondPart} ${firstPart}`;
  }
  
  // Si no es número primero, retornar las primeras 2 partes
  return `${firstPart}, ${secondPart}`;
};

// Helper para parsear la ciudad desde formatted_address
// Busca patrones comunes como "Ciudad Autónoma de Buenos Aires" o ciudades principales
const parseCityName = (formattedAddress?: string | null): string | null => {
  if (!formattedAddress) return null;
  
  const parts = formattedAddress.split(',').map(p => p.trim());
  
  // Buscar "Ciudad Autónoma" o "Ciudad de"
  const cityPattern = parts.find(p => 
    p.includes('Ciudad Autónoma') || 
    p.includes('Ciudad de') ||
    p.match(/^Ciudad\s+[A-Z]/)
  );
  
  if (cityPattern) return cityPattern;
  
  // Si no encontró patrón especial, buscar en posiciones típicas
  // Formato común: "número, calle, barrio, distrito, ciudad, comuna, provincia, código postal, país"
  // La ciudad suele estar en las posiciones 4-6
  if (parts.length >= 5) {
    // Intentar encontrar la parte más relevante (generalmente la más larga o la que no es código postal)
    const candidates = parts.slice(4, 7).filter(p => {
      // Filtrar códigos postales y comunas
      return !p.match(/^\d+$/) && 
             !p.match(/^[A-Z]\d{4}[A-Z]{3}$/) && 
             !p.toLowerCase().startsWith('comuna');
    });
    
    if (candidates.length > 0) {
      // Retornar el más largo o el primero
      return candidates.reduce((longest, current) => 
        current.length > longest.length ? current : longest
      );
    }
  }
  
  // Si todo falla, retornar la penúltima parte (antes del país)
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  
  return null;
};

// Componente para mostrar un campo de datos
const DataField = ({ 
  icon: Icon, 
  label, 
  value, 
  empty = 'No definido',
  href,
}: { 
  icon: any, 
  label: string, 
  value?: string | null, 
  empty?: string,
  href?: string,
}) => (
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
        <p className={`text-base font-medium ${value ? 'text-foreground' : 'text-muted-foreground italic'}`}>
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
);

interface EstablishmentProfile extends RestaurantOut {
  photos: string[];
  videos: string[];
  openingHours?: EstablishmentAvailabilityOut | null;
}

export default function EstablishmentProfilePage() {
  const { token, user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const establishmentIdFromUrl = Number(params.id);
  const [establishmentId, setEstablishmentId] = useState<number | null>(null);
  const [establishmentType, setEstablishmentType] = useState<'restaurant' | 'tours_agency' | null>(null);
  const [profile, setProfile] = useState<EstablishmentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!token || !establishmentIdFromUrl) {
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      // Verify user is a company
      if (user?.role !== 'company') {
        throw new Error('El usuario autenticado no es una empresa.');
      }

      // Load the specific establishment from the URL
      const establishment = await establishmentService.getRestaurant(establishmentIdFromUrl, token);
      setEstablishmentId(establishmentIdFromUrl);
      
      // Set establishment type (hardcoded for restaurant route)
      setEstablishmentType('restaurant');

      // Cargar horarios
      let openingHours: EstablishmentAvailabilityOut | null = null;
      try {
        openingHours = await establishmentService.getOpeningHours(establishmentIdFromUrl, 'restaurant');
      } catch (e) {
        console.error('Error al cargar horarios:', e);
      }

      // Cargar imágenes
      let photos: string[] = [];
      try {
        const imagesList = await establishmentMediaService.getImages(establishmentIdFromUrl);
        photos = imagesList.map(img => 
          establishmentMediaService.getImageFileUrl(establishmentIdFromUrl, img.id)
        );
      } catch (e) {
        console.error('Error al cargar imágenes:', e);
      }

      // Cargar videos
      let videos: string[] = [];
      try {
        const videosList = await establishmentMediaService.getVideos(establishmentIdFromUrl);
        videos = videosList.map(vid => 
          establishmentMediaService.getVideoFileUrl(establishmentIdFromUrl, vid.id)
        );
      } catch (e) {
        console.error('Error al cargar videos:', e);
      }

      const sanitizedProfile: EstablishmentProfile = {
        ...establishment,
        photos,
        videos,
        openingHours,
      };

      setProfile(sanitizedProfile);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar la información del establecimiento.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [token, user, establishmentIdFromUrl]);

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
    <RouteGuard requiredRole="company">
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
          ) : profile ? (
            <>
              {/* Header Simple */}
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h1 className="text-3xl font-bold text-foreground mb-2">
                    Mi Perfil de Establecimiento
                  </h1>
                  <p className="text-muted-foreground">
                    Información completa de tu establecimiento registrado en VibeTrip
                  </p>
                </div>
                <div className="flex gap-3">
                  <Button 
                    onClick={() => {
                      if (establishmentId && establishmentType) {
                        router.push(getEstablishmentRoute(establishmentId, establishmentType, '/profile/edit'));
                      }
                    }}
                    size="lg"
                    className="gap-2"
                    disabled={!establishmentId || !establishmentType}
                  >
                    <Edit2 className="h-4 w-4" />
                    Editar Datos
                  </Button>
                  <Button 
                    onClick={async () => {
                      if (!confirm('¿Estás seguro de que deseas eliminar este establecimiento? Esta acción no se puede deshacer.')) {
                        return;
                      }
                      
                      try {
                        if (establishmentType === 'restaurant') {
                          await establishmentService.deleteRestaurant(establishmentId!, token!);
                        } else {
                          await establishmentService.deleteToursAgency(establishmentId!, token!);
                        }
                        
                        // Redirigir a la lista de establecimientos después de eliminar
                        router.push('/company/establishments');
                      } catch (error) {
                        setLoadError(error instanceof Error ? error.message : 'Error al eliminar el establecimiento');
                      }
                    }}
                    size="lg"
                    variant="destructive"
                    className="gap-2"
                    disabled={!establishmentId || !establishmentType}
                  >
                    <CircleAlert className="h-4 w-4" />
                    Eliminar Establecimiento
                  </Button>
                </div>
              </div>

              <div className="space-y-6">
                {/* Información Básica - Card con gradiente sutil */}
                <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 via-background to-background">
                  <CardHeader className="border-b bg-gradient-to-r from-primary/10 to-transparent py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg flex-shrink-0">
                        <Building2 className="h-6 w-6 text-primary-foreground" />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-xl mb-1">Información Básica</CardTitle>
                        <CardDescription>Datos principales del establecimiento</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <DataField 
                        icon={Store} 
                        label="Nombre del Establecimiento" 
                        value={profile.title} 
                      />
                      <DataField 
                        icon={Building2} 
                        label="Tipo de Establecimiento" 
                        value="Restaurante"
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
                      {profile.capacity && (
                        <DataField 
                          icon={Users} 
                          label="Capacidad" 
                          value={`${profile.capacity} personas`} 
                        />
                      )}
                      {profile.openingHours?.duration && (
                        <DataField
                          icon={Clock}
                          label="Duración Estimada de Visita"
                          value={`${profile.openingHours.duration} horas`}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Descripción - Card simple con borde colorido */}
                {profile.description && (
                  <Card className="border-l-4 border-l-blue-500 shadow-md">
                    <CardHeader className="bg-blue-50/50 dark:bg-blue-950/10 py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                          <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                          <CardTitle className="mb-0.5">Descripción</CardTitle>
                          <CardDescription className="text-xs">Información sobre el establecimiento</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="p-4 rounded-lg border border-border/50 bg-card/50 backdrop-blur-sm">
                        <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                          {profile.description}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Grid de 2 columnas para Contacto y Redes Sociales */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Información de Contacto - Card con icono destacado */}
                  <Card className="border-2 hover:shadow-lg transition-shadow">
                    <CardHeader className="bg-gradient-to-r from-cyan-50 to-sky-50 dark:from-cyan-950/20 dark:to-sky-950/20 border-b py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-sky-500 flex items-center justify-center shadow-md flex-shrink-0">
                          <Phone className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="mb-0.5">Contacto</CardTitle>
                          <CardDescription className="text-xs">Información de contacto</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="space-y-3">
                        <DataField 
                          icon={Mail} 
                          label="Email de Contacto" 
                          value={profile.contact_email}
                          href={profile.contact_email ? `mailto:${profile.contact_email}` : undefined}
                        />
                        <DataField 
                          icon={Phone} 
                          label="Teléfono de Contacto" 
                          value={profile.contact_phone}
                          href={profile.contact_phone ? `tel:${profile.contact_phone}` : undefined}
                        />
                        <DataField 
                          icon={Globe} 
                          label="Sitio Web" 
                          value={profile.website}
                          href={profile.website ? (profile.website.startsWith('http') ? profile.website : `https://${profile.website}`) : undefined}
                        />
                      </div>
                    </CardContent>
                  </Card>

                  {/* Redes Sociales - Card con diseño especial */}
                  <Card className="border-2 hover:shadow-lg transition-shadow">
                    <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 border-b py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-md flex-shrink-0">
                          <Globe className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="mb-0.5">Redes Sociales</CardTitle>
                          <CardDescription className="text-xs">Enlaces a redes sociales</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {profile.social_networks && profile.social_networks.length > 0 ? (
                        <div className="space-y-2">
                          {profile.social_networks.map((link) => {
                            const href = link.startsWith('http') ? link : `https://${link}`;
                            return (
                              <a
                                key={link}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-3 p-3 rounded-lg border border-border/50 bg-gradient-to-r from-card to-card/50 hover:from-primary/5 hover:to-primary/10 hover:border-primary/30 hover:shadow-sm transition-all group"
                              >
                                <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                                  {getSocialIcon(link)}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                                    {link.replace(/^(https?:\/\/)?(www\.)?/, '')}
                                  </p>
                                </div>
                                <Check className="h-4 w-4 text-green-500 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </a>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 p-4 rounded-lg border border-dashed border-border/50 bg-muted/30">
                          <X className="h-4 w-4 text-muted-foreground/40 flex-shrink-0" />
                          <p className="text-muted-foreground italic text-sm">No hay redes sociales configuradas</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Ubicación - Card expandido con grid interno */}
                <Card className="border-2 border-emerald-200/50 dark:border-emerald-900/30">
                  <CardHeader className="bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 dark:from-emerald-950/20 dark:via-teal-950/20 dark:to-cyan-950/20 border-b py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-500 flex items-center justify-center shadow-lg flex-shrink-0">
                        <MapPin className="h-6 w-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-xl mb-1">Ubicación</CardTitle>
                        <CardDescription>Dirección y datos de ubicación completos</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      <DataField 
                        icon={MapPin} 
                        label="Dirección" 
                        value={parseStreetAddress(profile.formatted_address)}
                      />
                      <DataField 
                        icon={Building2} 
                        label="Ciudad" 
                        value={parseCityName(profile.formatted_address) || profile.locality}
                      />
                      <DataField 
                        icon={Globe} 
                        label="País" 
                        value={profile.country}
                      />
                      <DataField 
                        icon={Hash} 
                        label="Código Postal" 
                        value={profile.postal_code}
                      />
                      <DataField 
                        icon={MapPin} 
                        label="Localidad" 
                        value={profile.locality}
                      />
                      <DataField 
                        icon={MapPinned} 
                        label="Dirección Formateada (Google)" 
                        value={profile.formatted_address}
                        href={profile.formatted_address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(profile.formatted_address)}` : undefined}
                      />
                    </div>
                    
                    {/* Mapa de ubicación */}
                    {profile.latitude && profile.longitude && (
                      <div className="mt-6 pt-6 border-t border-border/50">
                        <div className="mb-4">
                          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-primary" />
                            Ubicación en el Mapa
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            Vista del mapa con la ubicación exacta del establecimiento
                          </p>
                        </div>
                        <div className="rounded-lg overflow-hidden border-2 border-border shadow-md">
                          <ReadOnlyMap 
                            coordinates={{ lat: profile.latitude, lng: profile.longitude }}
                            address={profile.formatted_address || ''}
                            neighbourhood={profile.locality || profile.additional_info || ''}
                            country={profile.country}
                          />
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Grid de 2 columnas para Fotos y Videos */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Fotos */}
                  <Card className="border-2 hover:shadow-lg transition-shadow">
                    <CardHeader className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border-b py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-md flex-shrink-0">
                          <ImageIcon className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="mb-0.5">Fotos ({profile.photos.length})</CardTitle>
                          <CardDescription className="text-xs">Galería de imágenes</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {profile.photos && profile.photos.length > 0 ? (
                        <div className="grid grid-cols-2 gap-3">
                          {profile.photos.map((photo) => (
                            <div 
                              key={photo}
                              className="relative aspect-video rounded-lg overflow-hidden border border-border/50 bg-muted group cursor-pointer hover:shadow-md transition-all"
                            >
                              <Image 
                                src={photo} 
                                alt={`Foto del establecimiento`}
                                fill
                                className="object-cover group-hover:scale-105 transition-transform duration-300"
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
                    <CardHeader className="bg-gradient-to-r from-rose-50 to-red-50 dark:from-rose-950/20 dark:to-red-950/20 border-b py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-rose-500 to-red-500 flex items-center justify-center shadow-md flex-shrink-0">
                          <Video className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="mb-0.5">Videos ({profile.videos.length})</CardTitle>
                          <CardDescription className="text-xs">Contenido multimedia</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      {profile.videos && profile.videos.length > 0 ? (
                        <div className="space-y-3">
                          {profile.videos.map((video) => (
                            <div 
                              key={video}
                              className="relative aspect-video rounded-lg overflow-hidden border border-border/50 bg-black group"
                            >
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
                  <CardHeader className="bg-gradient-to-r from-green-50 via-emerald-50 to-teal-50 dark:from-green-950/20 dark:via-emerald-950/20 dark:to-teal-950/20 border-b py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 via-emerald-500 to-teal-500 flex items-center justify-center shadow-lg flex-shrink-0">
                        <Clock className="h-6 w-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-xl mb-1">Horarios de Atención</CardTitle>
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
          ) : null}
        </div>
      </div>
    </RouteGuard>
  );
}
