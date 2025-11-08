'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { 
  MapPin, Phone, Mail, Globe, Star, Calendar, 
  Facebook, Instagram, Twitter, ArrowLeft, ExternalLink,
  Building2, Clock, ArrowRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { EstablishmentOut } from '@/services/establishmentService';
import { establishmentMediaService, type EstablishmentImage } from '@/services/establishmentMediaService';
import { activityService, type AppActivity } from '@/services/activityService';
import { mockEstablishments } from '@/mocks/company-data';

interface EstablishmentPublicProfileProps {
  establishment: EstablishmentOut;
}

export function EstablishmentPublicProfile({ establishment }: EstablishmentPublicProfileProps) {
  const router = useRouter();
  const [images, setImages] = useState<EstablishmentImage[]>([]);
  const [activities, setActivities] = useState<AppActivity[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [loadingMedia, setLoadingMedia] = useState(true);
  const [loadingActivities, setLoadingActivities] = useState(true);

  // Find company ID from mock data
  const mockEstablishment = mockEstablishments.find(e => e.id === establishment.id);
  const companyId = mockEstablishment?.companyId;

  // Cargar imágenes
  useEffect(() => {
    const fetchImages = async () => {
      try {
        const imgs = await establishmentMediaService.getImages(establishment.id);
        setImages(imgs);
      } catch (error) {
        console.error('Error cargando imágenes:', error);
      } finally {
        setLoadingMedia(false);
      }
    };
    fetchImages();
  }, [establishment.id]);

  // Cargar actividades
  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const acts = await activityService.fetchEstablishmentAppActivities(establishment.id, '');
        setActivities(acts);
      } catch (error) {
        console.error('Error cargando actividades:', error);
      } finally {
        setLoadingActivities(false);
      }
    };
    fetchActivities();
  }, [establishment.id]);

  // Helper para extraer dominio de URL de red social
  const getSocialIcon = (url: string) => {
    if (url.includes('facebook.com')) return <Facebook className="h-5 w-5" />;
    if (url.includes('instagram.com')) return <Instagram className="h-5 w-5" />;
    if (url.includes('twitter.com') || url.includes('x.com')) return <Twitter className="h-5 w-5" />;
    return <Globe className="h-5 w-5" />;
  };

  const getSocialName = (url: string) => {
    if (url.includes('facebook.com')) return 'Facebook';
    if (url.includes('instagram.com')) return 'Instagram';
    if (url.includes('twitter.com') || url.includes('x.com')) return 'Twitter';
    return 'Red Social';
  };

  // Calcular rating promedio de actividades
  const averageRating = activities.length > 0
    ? activities.reduce((sum, act) => sum + act.rating, 0) / activities.length
    : 0;

  const totalReviews = activities.reduce((sum, act) => sum + act.reviews, 0);

  return (
    <main className="min-h-screen bg-background">
      {/* Header con imagen */}
      <div className="relative h-[300px] lg:h-[400px] w-full overflow-hidden">
        {images.length > 0 ? (
          <Image
            src={establishmentMediaService.getImageFileUrl(establishment.id, images[currentImageIndex]?.id || images[0].id)}
            alt={establishment.name || 'Establecimiento'}
            fill
            className="object-cover"
            priority
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-cyan-500 to-blue-600" />
        )}
        
        {/* Overlay oscuro */}
        <div className="absolute inset-0 bg-black/40" />
        
        {/* Botón volver */}
        <Button
          variant="ghost"
          onClick={() => router.back()}
          className="absolute top-4 left-4 z-10 bg-black/50 text-white hover:bg-black/70"
        >
          <ArrowLeft className="h-5 w-5 mr-2" />
          Volver
        </Button>

        {/* Info superpuesta */}
        <div className="absolute bottom-0 left-0 right-0 p-6 lg:p-8 text-white">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-white/90 backdrop-blur-sm rounded-xl">
                <Building2 className="h-8 w-8 text-primary" />
              </div>
              <div className="flex-1">
                <h1 className="text-3xl lg:text-4xl font-bold mb-2">
                  {establishment.name || 'Establecimiento'}
                </h1>
                <div className="flex flex-wrap items-center gap-3">
                  {establishment.type && (
                    <Badge variant="secondary" className="bg-white/20 backdrop-blur-sm text-white border-white/30">
                      {establishment.type}
                    </Badge>
                  )}
                  {averageRating > 0 && (
                    <div className="flex items-center gap-1 bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span className="font-semibold">{averageRating.toFixed(1)}</span>
                      <span className="text-sm text-white/80">({totalReviews} reseñas)</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contenido principal */}
      <div className="max-w-7xl mx-auto px-4 py-8 lg:px-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Columna principal */}
          <div className="lg:col-span-2 space-y-6">
            {/* Descripción */}
            {establishment.description && (
              <Card className="p-6">
                <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                  <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500" />
                  Sobre nosotros
                </h2>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {establishment.description}
                </p>
              </Card>
            )}

            {/* Actividades */}
            <Card className="p-6">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500" />
                Actividades
              </h2>
              {loadingActivities ? (
                <div className="flex justify-center py-8">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                </div>
              ) : activities.length > 0 ? (
                <div className="grid md:grid-cols-2 gap-4">
                  {activities.map((activity) => (
                    <div
                      key={activity.id}
                      onClick={() => router.push(`/activity/${activity.id}`)}
                      className="group cursor-pointer overflow-hidden rounded-lg border border-border hover:border-primary transition-all hover:shadow-lg"
                    >
                      <div className="relative h-40 w-full overflow-hidden">
                        <Image
                          src={activity.image}
                          alt={activity.name}
                          fill
                          className="object-cover transition-transform group-hover:scale-110"
                        />
                      </div>
                      <div className="p-4">
                        <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors mb-1">
                          {activity.name}
                        </h3>
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            <span>{activity.rating}</span>
                          </div>
                          <span className="font-bold text-primary">${activity.price.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No hay actividades disponibles en este momento
                </p>
              )}
            </Card>

            {/* Galería de fotos */}
            {images.length > 0 && (
              <Card className="p-6">
                <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                  <div className="h-1 w-1 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500" />
                  Galería
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {images.map((img, index) => (
                    <div
                      key={img.id}
                      onClick={() => setCurrentImageIndex(index)}
                      className="relative h-32 cursor-pointer overflow-hidden rounded-lg border border-border hover:border-primary transition-all"
                    >
                      <Image
                        src={establishmentMediaService.getImageFileUrl(establishment.id, img.id)}
                        alt={`Foto ${index + 1}`}
                        fill
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Company Profile Card */}
            {companyId && (
              <Card className="p-6 bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20 hover:shadow-lg transition-all">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  Empresa
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Este establecimiento forma parte de una cadena. Explora todos nuestros locales.
                </p>
                <Button
                  onClick={() => router.push(`/company/${companyId}`)}
                  className="w-full group"
                  variant="default"
                >
                  Ver perfil de la empresa
                  <ArrowRight className="h-4 w-4 ml-2 transition-transform group-hover:translate-x-1" />
                </Button>
              </Card>
            )}

            {/* Información de contacto */}
            <Card className="p-6 sticky top-4">
              <h3 className="text-xl font-bold mb-4">Información de contacto</h3>
              <div className="space-y-3">
                {(establishment.formatted_address || establishment.address) && (
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    <MapPin className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Dirección</p>
                      <p className="text-sm text-muted-foreground">
                        {establishment.formatted_address || establishment.address}
                      </p>
                    </div>
                  </div>
                )}

                {(establishment.contact_phone || establishment.phone) && (
                  <a
                    href={`tel:${establishment.contact_phone || establishment.phone}`}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <Phone className="h-5 w-5 text-primary" />
                    <div>
                      <p className="text-sm font-medium">Teléfono</p>
                      <p className="text-sm text-muted-foreground">
                        {establishment.contact_phone || establishment.phone}
                      </p>
                    </div>
                  </a>
                )}

                {(establishment.contact_email || establishment.email) && (
                  <a
                    href={`mailto:${establishment.contact_email || establishment.email}`}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <Mail className="h-5 w-5 text-primary" />
                    <div>
                      <p className="text-sm font-medium">Email</p>
                      <p className="text-sm text-muted-foreground">
                        {establishment.contact_email || establishment.email}
                      </p>
                    </div>
                  </a>
                )}

                {establishment.website && (
                  <a
                    href={establishment.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <Globe className="h-5 w-5 text-primary" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">Sitio web</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {establishment.website}
                      </p>
                    </div>
                    <ExternalLink className="h-4 w-4 text-muted-foreground" />
                  </a>
                )}
              </div>

              {/* Redes sociales */}
              {establishment.social_networks && establishment.social_networks.length > 0 && (
                <div className="mt-6 pt-6 border-t border-border">
                  <h4 className="text-sm font-semibold mb-3">Redes sociales</h4>
                  <div className="space-y-2">
                    {establishment.social_networks.map((url, index) => (
                      <a
                        key={index}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors group"
                      >
                        <div className="text-primary group-hover:scale-110 transition-transform">
                          {getSocialIcon(url)}
                        </div>
                        <span className="text-sm text-muted-foreground group-hover:text-foreground">
                          {getSocialName(url)}
                        </span>
                        <ExternalLink className="h-3 w-3 text-muted-foreground ml-auto" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
