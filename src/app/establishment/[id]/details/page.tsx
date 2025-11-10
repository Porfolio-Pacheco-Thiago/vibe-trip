'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { establishmentService, type RestaurantOut, type ToursAgencyOut } from '@/services/establishmentService';
import { ownerService } from '@/services/ownerService';
import { BackButton } from '@/components/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertTitle } from '@/components/ui/alert-1';
import {
  Building2,
  MapPin,
  Mail,
  Phone,
  Globe,
  Users,
  Star,
  Edit,
  Instagram,
  Facebook,
  Twitter,
  FileText,
  AlertCircle,
  Image as ImageIcon,
  Video,
} from 'lucide-react';
import dynamic from 'next/dynamic';

// Importar mapa dinámicamente (solo cliente)
const ReadOnlyMap = dynamic(
  () => import('@/components/business/read-only-map'),
  { 
    ssr: false,
    loading: () => (
      <div className="h-[300px] w-full rounded-lg border border-border bg-muted/20 flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Cargando mapa...</p>
      </div>
    )
  }
);

type EstablishmentData = RestaurantOut | ToursAgencyOut;

export default function EstablishmentDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { token, user } = useAuth();
  const establishmentId = Number(params.id);

  const [establishment, setEstablishment] = useState<EstablishmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    const fetchEstablishment = async () => {
      if (!token || !establishmentId) return;

      setLoading(true);
      setError(null);

      try {
        // Obtener el owner actual para usar su ID al buscar tours agencies
        let currentOwnerId: number | undefined;
        try {
          const currentOwner = await ownerService.getCurrentOwner(token);
          currentOwnerId = currentOwner.id;
        } catch (e) {
          console.warn('No se pudo obtener el owner actual:', e);
        }
        
        // Intentar obtener como restaurante primero
        const restaurants = await establishmentService.listRestaurants(token);
        let foundEstablishment = restaurants.find(r => r.id === establishmentId);
        
        // Si encontramos un restaurant, usar su owner_id para buscar tours agencies
        if (foundEstablishment) {
          currentOwnerId = foundEstablishment.owner_id;
        }
        
        // Si no se encuentra, intentar con agencias de tours
        if (!foundEstablishment) {
          // Usar ownerId si está disponible, de lo contrario el servicio usará fallback
          const toursAgencies = await establishmentService.listToursAgencies(token, currentOwnerId);
          foundEstablishment = toursAgencies.find(t => t.id === establishmentId);
        }

        if (!foundEstablishment) {
          setError('Establecimiento no encontrado');
          return;
        }

        setEstablishment(foundEstablishment);
        
        // Verificar si el usuario es el dueño
        setIsOwner(foundEstablishment.owner_id === user?.id);
      } catch (err) {
        console.error('Error fetching establishment:', err);
        setError(err instanceof Error ? err.message : 'Error al cargar el establecimiento');
      } finally {
        setLoading(false);
      }
    };

    fetchEstablishment();
  }, [token, establishmentId, user]);

  const handleEdit = () => {
    router.push(`/establishment/${establishmentId}/profile/edit`);
  };

  const isRestaurant = (est: EstablishmentData): est is RestaurantOut => {
    return 'capacity' in est;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
        <div className="container mx-auto px-4 py-8 max-w-5xl">
          <Skeleton className="h-10 w-40 mb-6" />
          <Skeleton className="h-64 w-full mb-6" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !establishment) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
        <div className="container mx-auto px-4 py-8 max-w-5xl">
          <BackButton />
          <Alert variant="destructive" appearance="light" className="mt-6">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>
              {error || 'No se pudo cargar el establecimiento'}
            </AlertTitle>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <BackButton />

        {/* Header */}
        <div className="mt-6 mb-8">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-4xl font-bold">{establishment.title}</h1>
                <Badge variant={isRestaurant(establishment) ? 'default' : 'secondary'} className="text-sm">
                  {isRestaurant(establishment) ? 'Restaurante' : 'Agencia de Tours'}
                </Badge>
              </div>
              {establishment.review_score !== undefined && establishment.review_score > 0 && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                  <span className="font-semibold">{establishment.review_score.toFixed(1)}</span>
                  <span className="text-sm">de 5</span>
                </div>
              )}
            </div>

            {(isOwner || user?.role === 'company') && (
              <Button onClick={handleEdit} size="lg" className="gap-2 shadow-md">
                <Edit className="w-4 h-4" />
                Editar Establecimiento
              </Button>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="space-y-6">
          {/* Descripción */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Descripción
              </CardTitle>
            </CardHeader>
            <CardContent>
              {establishment.description ? (
                <p className="text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {establishment.description}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No hay descripción definida
                </p>
              )}
            </CardContent>
          </Card>

          {/* Información de Contacto */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5" />
                Información de Contacto
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground mb-1">Email</p>
                  {establishment.contact_email ? (
                    <a 
                      href={`mailto:${establishment.contact_email}`}
                      className="text-primary hover:underline font-medium"
                    >
                      {establishment.contact_email}
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No definido</p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground mb-1">Teléfono</p>
                  {establishment.contact_phone ? (
                    <a 
                      href={`tel:${establishment.contact_phone}`}
                      className="text-primary hover:underline font-medium"
                    >
                      {establishment.contact_phone}
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No definido</p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Globe className="w-5 h-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground mb-1">Sitio Web</p>
                  {establishment.website ? (
                    <a 
                      href={establishment.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline font-medium break-all"
                    >
                      {establishment.website}
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No definido</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Ubicación */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-5 h-5" />
                Ubicación
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Dirección</p>
                {establishment.formatted_address ? (
                  <p className="font-medium">{establishment.formatted_address}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No definida</p>
                )}
              </div>

              {establishment.locality && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Localidad</p>
                  <p>{establishment.locality}</p>
                </div>
              )}

              {establishment.postal_code && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Código Postal</p>
                  <p>{establishment.postal_code}</p>
                </div>
              )}

              <div>
                <p className="text-sm text-muted-foreground mb-1">País</p>
                {establishment.country ? (
                  <p>{establishment.country}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No definido</p>
                )}
              </div>

              {establishment.additional_info && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Información Adicional</p>
                  <p className="text-sm">{establishment.additional_info}</p>
                </div>
              )}

              {/* Mapa */}
              {establishment.latitude && establishment.longitude ? (
                <div className="mt-4 pt-4 border-t">
                  <ReadOnlyMap
                    coordinates={{
                      lat: establishment.latitude,
                      lng: establishment.longitude
                    }}
                    zoom={15}
                  />
                </div>
              ) : (
                <div className="mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground italic text-center py-8">
                    No hay coordenadas definidas para mostrar en el mapa
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Redes Sociales */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="w-5 h-5" />
                Redes Sociales
              </CardTitle>
            </CardHeader>
            <CardContent>
              {establishment.social_networks && establishment.social_networks.length > 0 ? (
                <div className="flex flex-wrap gap-3">
                  {establishment.social_networks.map((social, index) => {
                    const lowerSocial = social.toLowerCase();
                    let icon = <Globe className="w-4 h-4" />;
                    let label = 'Sitio web';
                    
                    if (lowerSocial.includes('instagram')) {
                      icon = <Instagram className="w-4 h-4" />;
                      label = 'Instagram';
                    } else if (lowerSocial.includes('facebook')) {
                      icon = <Facebook className="w-4 h-4" />;
                      label = 'Facebook';
                    } else if (lowerSocial.includes('twitter') || lowerSocial.includes('x.com')) {
                      icon = <Twitter className="w-4 h-4" />;
                      label = 'Twitter/X';
                    }

                    return (
                      <a
                        key={index}
                        href={social.startsWith('http') ? social : `https://${social}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-4 py-2 rounded-lg border hover:bg-accent transition-colors"
                      >
                        {icon}
                        <span className="text-sm">{label}</span>
                      </a>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No hay redes sociales definidas
                </p>
              )}
            </CardContent>
          </Card>

          {/* Información Específica de Restaurante */}
          {isRestaurant(establishment) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="w-5 h-5" />
                  Información del Restaurante
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground mb-1">Capacidad</p>
                    {establishment.capacity ? (
                      <p className="font-semibold">{establishment.capacity} personas</p>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">No definida</p>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground mb-2">Menú</p>
                  {establishment.menu_pdf_url ? (
                    <a
                      href={establishment.menu_pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-primary hover:underline font-medium"
                    >
                      <FileText className="w-5 h-5" />
                      Ver Menú (PDF)
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No hay menú cargado</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Galería de Imágenes y Videos */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5" />
                Galería Multimedia
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Imágenes */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <ImageIcon className="w-4 h-4 text-muted-foreground" />
                    <h3 className="font-medium">Imágenes</h3>
                  </div>
                  <div className="text-center py-8 bg-muted/20 rounded-lg border-2 border-dashed">
                    <ImageIcon className="w-12 h-12 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground italic">
                      No hay imágenes cargadas
                    </p>
                    {isOwner && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Puedes agregar imágenes desde la sección de edición
                      </p>
                    )}
                  </div>
                </div>

                {/* Videos */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Video className="w-4 h-4 text-muted-foreground" />
                    <h3 className="font-medium">Videos</h3>
                  </div>
                  <div className="text-center py-8 bg-muted/20 rounded-lg border-2 border-dashed">
                    <Video className="w-12 h-12 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground italic">
                      No hay videos cargados
                    </p>
                    {isOwner && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Puedes agregar videos desde la sección de edición
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
