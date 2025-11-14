'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Calendar, Clock, Users, User, Mail, Phone, CreditCard, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { BackButton } from '@/components/shared';
import { type RestaurantOut } from '@/services/establishmentService';
import { establishmentMediaService, type EstablishmentImage } from '@/services/establishmentMediaService';
import { useAuth } from '@/contexts/auth-context';
import { buildImageUrl } from '@/lib/api-config';

interface RestaurantBookingConfirmationProps {
  restaurant: RestaurantOut;
  date: Date;
  time: string;
}

interface BookingForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  guests: number;
  specialRequests: string;
}

export default function RestaurantBookingConfirmation({
  restaurant,
  date,
  time
}: RestaurantBookingConfirmationProps) {
  const router = useRouter();
  const { user } = useAuth();
  
  const [form, setForm] = useState<BookingForm>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    guests: 2,
    specialRequests: ''
  });
  
  const [loading, setLoading] = useState(false);
  const [restaurantImage, setRestaurantImage] = useState<string>('/placeholder.svg');

  // Cargar imagen del restaurante
  useEffect(() => {
    const loadRestaurantImage = async () => {
      try {
        console.log('🖼️ [Confirmation] Loading image for restaurant:', restaurant.id);
        const images = await establishmentMediaService.getImages(restaurant.id, 'restaurant');
        console.log('🖼️ [Confirmation] Images received:', images);
        if (images && images.length > 0) {
          // Construir URL completa de la imagen
          const fullImageUrl = buildImageUrl(images[0].image_url);
          console.log('🖼️ [Confirmation] Setting full image URL:', fullImageUrl);
          setRestaurantImage(fullImageUrl);
        } else {
          console.log('🖼️ [Confirmation] No images found, using placeholder');
        }
      } catch (error) {
        console.error('❌ [Confirmation] Error loading restaurant image:', error);
        // Mantener el placeholder en caso de error
      }
    };

    if (restaurant?.id) {
      loadRestaurantImage();
    }
  }, [restaurant?.id]);

  // Autocompletar datos del usuario autenticado
  useEffect(() => {
    if (user) {
      setForm(prev => ({
        ...prev,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        email: user.email || '',
        phone: user.phone || ''
      }));
    }
  }, [user]);

  const handleInputChange = (field: keyof BookingForm, value: string | number) => {
    setForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Redirigir a la página de pago con los datos de la reserva
      const bookingData = encodeURIComponent(JSON.stringify({
        restaurant: {
          ...restaurant,
          imageUrl: restaurantImage // Incluir la imagen
        },
        date: date.toISOString(),
        time,
        ...form
      }));
      
      router.push(`/booking/payment?data=${bookingData}`);
      
    } catch (error) {
      console.error('Error al procesar reserva:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
        <BackButton variant="minimal" className="mb-6" />

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          Confirmar Reserva
        </h1>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Formulario de Reserva */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Datos del Reservante</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="firstName">Nombre *</Label>
                      <Input
                        id="firstName"
                        value={form.firstName}
                        onChange={(e) => handleInputChange('firstName', e.target.value)}
                        placeholder="Tu nombre"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="lastName">Apellido *</Label>
                      <Input
                        id="lastName"
                        value={form.lastName}
                        onChange={(e) => handleInputChange('lastName', e.target.value)}
                        placeholder="Tu apellido"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="email">Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        value={form.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        placeholder="tu@email.com"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Teléfono *</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={form.phone}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                        placeholder="+54 11 1234-5678"
                        required
                      />
                    </div>
                  </div>

                  <div className="max-w-xs">
                    <Label htmlFor="guests">Número de comensales *</Label>
                    <Input
                      id="guests"
                      type="number"
                      min="1"
                      max={restaurant.capacity || 10}
                      value={form.guests}
                      onChange={(e) => handleInputChange('guests', parseInt(e.target.value) || 1)}
                      required
                    />
                    <p className="text-sm text-muted-foreground mt-1">
                      Máximo {restaurant.capacity || 10} personas
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="specialRequests">Solicitudes especiales</Label>
                    <Textarea
                      id="specialRequests"
                      value={form.specialRequests}
                      onChange={(e) => handleInputChange('specialRequests', e.target.value)}
                      placeholder="Alergias alimentarias, ocasión especial, preferencias de mesa, etc."
                      rows={3}
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 text-base font-semibold lg:h-14 lg:text-lg"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                        Procesando...
                      </>
                    ) : (
                      <>
                        <CreditCard className="mr-2 h-5 w-5" />
                        Pagar
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Resumen de la Reserva */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Resumen de Reserva</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Restaurante */}
                <div className="flex gap-3">
                  <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md">
                    <Image
                      src={restaurantImage}
                      alt={restaurant.title || 'Restaurante'}
                      fill
                      className="object-cover"
                      onError={() => {
                        console.log('❌ [Confirmation] Image failed to load, using placeholder');
                        setRestaurantImage('/placeholder.svg');
                      }}
                    />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground">
                      {restaurant.title}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {restaurant.description}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Detalles de la Reserva */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Fecha:</span>
                    <span>{formatDate(date)}</span>
                  </div>

                  <div className="flex items-center gap-3 text-sm">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Hora:</span>
                    <span>{time}</span>
                  </div>

                  <div className="flex items-center gap-3 text-sm">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Comensales:</span>
                    <span>{form.guests} {form.guests === 1 ? 'persona' : 'personas'}</span>
                  </div>
                </div>

                <Separator />

                {/* Precio */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Precio por persona:</span>
                    <span className="font-medium">$1.00 USD</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Cantidad de personas:</span>
                    <span className="font-medium">× {form.guests}</span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Total:</span>
                    <span className="text-xl font-bold text-primary">
                      ${form.guests.toFixed(2)} USD
                    </span>
                  </div>
                </div>

                <Separator />

                {/* Información de Contacto */}
                <div className="space-y-2">
                  <h4 className="font-medium text-sm">Información del restaurante</h4>
                  {restaurant.contact_email && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Mail className="h-3 w-3" />
                      <span>{restaurant.contact_email}</span>
                    </div>
                  )}
                  {restaurant.contact_phone && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Phone className="h-3 w-3" />
                      <span>{restaurant.contact_phone}</span>
                    </div>
                  )}
                </div>

                {/* Política de Cancelación */}
                <div className="mt-4 p-3 bg-muted rounded-lg">
                  <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                    Política de Cancelación
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Puedes cancelar tu reserva hasta 2 horas antes del horario reservado.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
