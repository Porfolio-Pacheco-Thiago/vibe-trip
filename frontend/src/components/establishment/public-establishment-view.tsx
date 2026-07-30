'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Store,
  Mail,
  Phone,
  MapPin,
  Globe,
  Clock,
  Image as ImageIcon,
  Video,
  Facebook,
  Instagram,
  Twitter,
  Building2,
  ArrowLeft,
  Star,
} from 'lucide-react';
import {
  establishmentService,
  type EstablishmentOut,
} from '@/services/establishmentService';
import { establishmentMediaService } from '@/services/establishmentMediaService';
import Image from 'next/image';
import ReadOnlyMap from '@/components/business/read-only-map';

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

interface EstablishmentPublicProfile {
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
}

interface PublicEstablishmentViewProps {
  establishmentId: number;
  initialData?: EstablishmentOut;
}

export default function PublicEstablishmentView({ 
  establishmentId, 
  initialData 
}: PublicEstablishmentViewProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<EstablishmentPublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);

        // Intentar obtener datos del establecimiento públicamente
        let establishmentData: EstablishmentOut;
        
        if (initialData) {
          establishmentData = initialData;
        } else {
          // Usar endpoint público sin autenticación
          try {
            establishmentData = await establishmentService.getPublicEstablishment(establishmentId);
          } catch (err) {
            // Si falla, intentar con los endpoints de media directamente
            // Esto es un workaround hasta que exista un endpoint público completo
            console.error('No hay endpoint público, mostrando datos limitados');
            establishmentData = {
              id: establishmentId,
              email: '',
              name: `Establecimiento #${establishmentId}`,
              description: '',
            } as EstablishmentOut;
          }
        }

        // Mapear social_networks array a objeto { facebook, instagram, twitter }
        const socialMedia: SocialMedia = { facebook: '', instagram: '', twitter: '' };
        if (Array.isArray(establishmentData.social_networks)) {
          establishmentData.social_networks.forEach((url: string) => {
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
          const estType = establishmentData.type === 'restaurant' ? 'restaurant' : 'tours_agency';
          const horariosData = await establishmentService.getOpeningHours(establishmentId, estType);
          if (!horariosData) {
            horarios = [];
          } else {
            // Cast to any to simplify runtime extraction of keys coming from backend
            const hd: any = horariosData;
            const diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
            const diasMap = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
            const bloques: { [key: string]: { dias: string[], inicio: string, fin: string } } = {};

            diasMap.forEach((dia, idx) => {
              const openKey = `${dia}_open_hour`;
              const closeKey = `${dia}_close_hour`;
              const open = hd[openKey];
              const close = hd[closeKey];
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
          }
        } catch (e) {
          console.error('Error al cargar horarios:', e);
        }

        // Cargar imágenes
        let photos: string[] = [];
        try {
          const imagesList = await establishmentMediaService.getImages(establishmentId);
          photos = imagesList.map(img => 
            establishmentMediaService.getImageFileUrl(establishmentId, img.id)
          );
        } catch (e) {
          console.error('Error al cargar imágenes:', e);
        }

        // Cargar videos
        let videos: string[] = [];
        try {
          const videosList = await establishmentMediaService.getVideos(establishmentId);
          videos = videosList.map(vid => 
            establishmentMediaService.getVideoFileUrl(establishmentId, vid.id)
          );
        } catch (e) {
          console.error('Error al cargar videos:', e);
        }

        const publicProfile: EstablishmentPublicProfile = {
          name: establishmentData.name || 'Sin nombre',
          email: establishmentData.email || '',
          type: establishmentData.type || '',
          phone: establishmentData.contact_phone || establishmentData.phone || '',
          address: establishmentData.formatted_address || establishmentData.address || '',
          website: establishmentData.website || '',
          description: establishmentData.description || '',
          socialMedia,
          coordinates: (typeof establishmentData.latitude === 'number' && typeof establishmentData.longitude === 'number')
            ? { lat: establishmentData.latitude, lng: establishmentData.longitude }
            : undefined,
          horarios,
          photos,
          videos,
        };

        setProfile(publicProfile);
      } catch (err) {
        console.error('Error cargando perfil:', err);
        setError('No se pudo cargar la información del establecimiento');
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [establishmentId, initialData]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary/20 border-t-primary mx-auto" />
          <p className="text-sm text-muted-foreground">Cargando información...</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-muted-foreground">{error || 'Establecimiento no encontrado'}</p>
          <Button onClick={() => router.back()}>Volver</Button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4 max-w-5xl">
        {/* Header con botón volver */}
        <Button
          variant="ghost"
          onClick={() => router.back()}
          className="mb-6 gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </Button>

        {/* Hero Section */}
        <div className="mb-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <Store className="h-8 w-8 text-primary" />
                <h1 className="text-4xl font-bold text-foreground">{profile.name}</h1>
              </div>
              {profile.type && (
                <Badge variant="secondary" className="text-base px-4 py-1">
                  {profile.type}
                </Badge>
              )}
            </div>
          </div>

          {profile.description && (
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              {profile.description}
            </p>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Columna Izquierda */}
          <div className="space-y-6">
            {/* Contacto */}
            {(profile.email || profile.phone || profile.website) && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Phone className="h-5 w-5" />
                    Contacto
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {profile.email && (
                    <div className="flex items-start gap-3">
                      <Mail className="h-5 w-5 text-primary mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground">Email</p>
                        <a href={`mailto:${profile.email}`} className="font-medium hover:text-primary">
                          {profile.email}
                        </a>
                      </div>
                    </div>
                  )}
                  {profile.phone && (
                    <div className="flex items-start gap-3">
                      <Phone className="h-5 w-5 text-primary mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground">Teléfono</p>
                        <a href={`tel:${profile.phone}`} className="font-medium hover:text-primary">
                          {profile.phone}
                        </a>
                      </div>
                    </div>
                  )}
                  {profile.website && (
                    <div className="flex items-start gap-3">
                      <Globe className="h-5 w-5 text-primary mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground">Sitio web</p>
                        <a
                          href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-primary hover:underline break-all"
                        >
                          {profile.website}
                        </a>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Redes Sociales */}
            {(profile.socialMedia.facebook || profile.socialMedia.instagram || profile.socialMedia.twitter) && (
              <Card>
                <CardHeader>
                  <CardTitle>Redes Sociales</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3">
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
                    {profile.horarios.map((horario) => (
                      <div key={`${horario.dias.join('-')}-${horario.inicio}-${horario.fin}`} className="flex justify-between items-start py-2 border-b last:border-0">
                        <div className="flex-1">
                          <p className="font-medium text-sm">
                            {horario.dias.join(', ')}
                          </p>
                        </div>
                        <div className="text-sm text-muted-foreground font-mono">
                          {horario.inicio} - {horario.fin}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Columna Derecha */}
          <div className="space-y-6">
            {/* Ubicación con Mapa */}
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
                      <MapPin className="h-5 w-5 text-primary mt-1 flex-shrink-0" />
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
                  
                  {/* Botón Ver en Google Maps - Siempre visible si hay dirección */}
                  {profile.address && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(profile.address || `${profile.coordinates?.lat},${profile.coordinates?.lng}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 flex items-center justify-center gap-2 w-full py-3 px-4 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white text-base font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 active:scale-95"
                      style={{
                        background: 'linear-gradient(to right, #06b6d4, #14b8a6)',
                        color: 'white'
                      }}
                    >
                      <MapPin className="h-5 w-5" />
                      Ver en Google Maps
                    </a>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Galería de Fotos */}
        {profile.photos.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5" />
                Galería de Fotos ({profile.photos.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {profile.photos.map((photo) => (
                  <div key={photo} className="relative aspect-square rounded-lg overflow-hidden bg-muted group">
                    <Image
                      src={photo}
                      alt="Foto del establecimiento"
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Galería de Videos */}
        {profile.videos.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5" />
                Videos ({profile.videos.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {profile.videos.map((video) => (
                  <div key={video} className="relative aspect-video rounded-lg overflow-hidden bg-muted">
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
      </div>
    </main>
  );
}
