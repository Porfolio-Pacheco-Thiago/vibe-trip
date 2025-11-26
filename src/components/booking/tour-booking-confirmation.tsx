'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Calendar, Clock, Users, User, Mail, Phone, CreditCard, DollarSign, MapPin, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { BackButton } from '@/components/shared';
import { type TourOut } from '@/services/establishmentService';
import { tourMediaService } from '@/services/tourMediaService';
import { useAuth } from '@/contexts/auth-context';
import { buildImageUrl } from '@/lib/api-config';

interface TourBookingConfirmationProps {
  tour: TourOut;
  date: Date;
  time: string;
}

interface BookingForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  participants: number;
  specialRequests: string;
}

interface DiscountTier {
  points: number;
  discount: number;
  label: string;
}

export default function TourBookingConfirmation({
  tour,
  date,
  time
}: TourBookingConfirmationProps) {
  const router = useRouter();
  const { user, refreshUserProfile } = useAuth();

  // Refrescar perfil al montar para obtener puntos actualizados (solo una vez)
  useEffect(() => {
    let mounted = true;
    refreshUserProfile().catch((err) => {
      // Silenciar errores de red para no interrumpir el formulario
      if (mounted) {
        console.warn('Could not refresh user profile:', err);
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Solo ejecutar una vez al montar

  // Puntos del usuario (obtenidos desde el contexto de autenticación)
  const userPoints = user?.gamification_points || 0;

  // Niveles de descuento disponibles
  const discountTiers: DiscountTier[] = [
    { points: 0, discount: 0, label: 'Sin descuento' },
    { points: 1500, discount: 10, label: '10% de descuento (1,500 pts)' },
    { points: 2500, discount: 20, label: '20% de descuento (2,500 pts)' },
    { points: 5000, discount: 30, label: '30% de descuento (5,000 pts)' }
  ];

  const [form, setForm] = useState<BookingForm>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    participants: 1,
    specialRequests: ''
  });

  const [selectedDiscount, setSelectedDiscount] = useState<DiscountTier>(discountTiers[0]);
  const [loading, setLoading] = useState(false);
  const [tourImage, setTourImage] = useState<string>('/placeholder.svg');

  // Cargar imagen del tour
  useEffect(() => {
    const loadTourImage = async () => {
      try {
        console.log('🖼️ [Tour Confirmation] Loading image for tour:', tour.id);
        const images = await tourMediaService.getImages(tour.id);
        console.log('🖼️ [Tour Confirmation] Images received:', images);
        if (images && images.length > 0) {
          // Construir URL completa de la imagen
          const fullImageUrl = buildImageUrl(images[0].image_url);
          console.log('🖼️ [Tour Confirmation] Setting full image URL:', fullImageUrl);
          setTourImage(fullImageUrl);
        } else {
          console.log('🖼️ [Tour Confirmation] No images found, using placeholder');
        }
      } catch (error) {
        console.error('❌ [Tour Confirmation] Error loading tour image:', error);
        // Mantener el placeholder en caso de error
      }
    };

    if (tour?.id) {
      loadTourImage();
    }
  }, [tour?.id]);

  // Autocompletar datos del usuario autenticado (solo si los campos están vacíos)
  useEffect(() => {
    if (user) {
      setForm(prev => ({
        ...prev,
        // Solo autocompletar si el campo está vacío para no sobrescribir lo que el usuario escriba
        firstName: prev.firstName || user.first_name || '',
        lastName: prev.lastName || user.last_name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || ''
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Solo ejecutar una vez al montar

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
      // Calcular descuento
      const subtotal = form.participants * 1.00;
      const discountAmount = (subtotal * selectedDiscount.discount) / 100;
      const total = subtotal - discountAmount;

      // Preparar datos de descuento (solo si hay descuento aplicado)
      const discountData = selectedDiscount.discount > 0 ? {
        points: selectedDiscount.points,
        discount: selectedDiscount.discount,
        amount: discountAmount,
        subtotal: subtotal,
        total: total
      } : undefined;

      // Redirigir a la página de pago con los datos de la reserva
      const bookingData = encodeURIComponent(JSON.stringify({
        tour: {
          ...tour,
          imageUrl: tourImage // Incluir la imagen
        },
        date: date.toISOString(),
        time,
        ...form,
        isTour: true, // Flag para identificar que es un tour
        discount: discountData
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

  const calculateTotal = () => {
    // Precio fijo de $1.00 USD por persona
    const pricePerPerson = 1.00;
    const subtotal = pricePerPerson * form.participants;
    const discountAmount = (subtotal * selectedDiscount.discount) / 100;
    return subtotal - discountAmount;
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
        <BackButton variant="minimal" className="mb-6" />

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          Confirmar Reserva de Tour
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
                    <Label htmlFor="participants">Número de participantes *</Label>
                    <Input
                      id="participants"
                      type="number"
                      min="1"
                      max={tour.capacity || 20}
                      value={form.participants}
                      onChange={(e) => handleInputChange('participants', parseInt(e.target.value) || 1)}
                      required
                    />
                    <p className="text-sm text-muted-foreground mt-1">
                      Máximo {tour.capacity || 20} personas
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="specialRequests">Solicitudes especiales</Label>
                    <Textarea
                      id="specialRequests"
                      value={form.specialRequests}
                      onChange={(e) => handleInputChange('specialRequests', e.target.value)}
                      placeholder="Requisitos especiales, condiciones médicas, necesidades de accesibilidad, etc."
                      rows={3}
                    />
                  </div>

                  <Separator className="my-6" />

                  {/* Sistema de Descuentos con Puntos */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">Usa tus puntos</h3>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Puntos disponibles</p>
                        <p className="text-2xl font-bold text-primary">{userPoints.toLocaleString()}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {discountTiers.map((tier) => {
                        const isAvailable = userPoints >= tier.points;
                        const isSelected = selectedDiscount.points === tier.points;
                        const savingsAmount = ((form.participants * 1.00) * tier.discount) / 100;

                        return (
                          <button
                            key={tier.points}
                            type="button"
                            onClick={() => isAvailable && setSelectedDiscount(tier)}
                            disabled={!isAvailable}
                            className={`w-full p-4 rounded-lg border-2 text-left transition-all ${isSelected
                                ? 'border-primary bg-primary/10'
                                : isAvailable
                                  ? 'border-gray-200 hover:border-primary/50 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800'
                                  : 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed dark:border-gray-800 dark:bg-gray-900'
                              }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold">{tier.label}</span>
                                  {isSelected && (
                                    <Check className="h-5 w-5 text-primary" />
                                  )}
                                </div>
                                {tier.discount > 0 && (
                                  <p className="text-sm text-muted-foreground mt-1">
                                    Ahorras: ${savingsAmount.toFixed(2)} USD
                                  </p>
                                )}
                                {!isAvailable && tier.points > 0 && (
                                  <p className="text-xs text-destructive mt-1">
                                    Necesitas {(tier.points - userPoints).toLocaleString()} puntos más
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {selectedDiscount.discount > 0 && (
                      <div className="p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800">
                        <p className="text-sm text-green-800 dark:text-green-200">
                          🎉 ¡Genial! Usarás <strong>{selectedDiscount.points.toLocaleString()} puntos</strong> para obtener un <strong>{selectedDiscount.discount}% de descuento</strong>
                        </p>
                      </div>
                    )}

                    <div className="p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                      <p className="text-xs text-blue-800 dark:text-blue-200">
                        <strong>Importante:</strong> El monto de reserva se descontará de los gastos del tour. El descuento con puntos se aplicará sobre los consumos del establecimiento.
                      </p>
                    </div>
                  </div>

                  <Separator className="my-6" />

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
                        Proceder al Pago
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
                {/* Tour */}
                <div className="flex gap-3">
                  <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md">
                    <Image
                      src={tourImage}
                      alt={tour.title || 'Tour'}
                      fill
                      className="object-cover"
                      onError={() => {
                        console.log('❌ [Tour Confirmation] Image failed to load, using placeholder');
                        setTourImage('/placeholder.svg');
                      }}
                    />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground">
                      {tour.title}
                    </h3>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {tour.description}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Detalles de la Reserva */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Fecha:</span>
                    <span className="text-xs">{formatDate(date)}</span>
                  </div>

                  <div className="flex items-center gap-3 text-sm">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Hora:</span>
                    <span>{time}</span>
                  </div>

                  <div className="flex items-center gap-3 text-sm">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">Participantes:</span>
                    <span>{form.participants} {form.participants === 1 ? 'persona' : 'personas'}</span>
                  </div>

                  {tour.formatted_address && (
                    <div className="flex items-start gap-3 text-sm">
                      <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                      <div className="flex-1">
                        <span className="font-medium">Ubicación:</span>
                        <p className="text-muted-foreground text-xs mt-1">{tour.formatted_address}</p>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                {/* Precio con descuento */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Precio por persona:</span>
                    <span className="font-medium">$1.00 USD</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Cantidad de personas:</span>
                    <span className="font-medium">× {form.participants}</span>
                  </div>

                  {selectedDiscount.discount > 0 && (
                    <>
                      <Separator />
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Subtotal:</span>
                        <span className="font-medium">${(form.participants * 1.00).toFixed(2)} USD</span>
                      </div>
                      <div className="flex items-center justify-between text-sm text-green-600 dark:text-green-400">
                        <span>Descuento ({selectedDiscount.discount}%):</span>
                        <span className="font-medium">
                          -${(((form.participants * 1.00) * selectedDiscount.discount) / 100).toFixed(2)} USD
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Puntos usados:</span>
                        <span>{selectedDiscount.points.toLocaleString()} pts</span>
                      </div>
                    </>
                  )}

                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Total:</span>
                    <span className="text-xl font-bold text-primary">
                      ${calculateTotal().toFixed(2)} USD
                    </span>
                  </div>

                  {selectedDiscount.discount > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Ahorro total:</span>
                      <span className="font-semibold text-green-600 dark:text-green-400">
                        ${(((form.participants * 1.00) * selectedDiscount.discount) / 100).toFixed(2)} USD
                      </span>
                    </div>
                  )}
                </div>

                {/* Política de Cancelación */}
                <div className="mt-4 p-3 bg-muted rounded-lg">
                  <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                    Política de Cancelación
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Puedes cancelar tu reserva hasta 24 horas antes del tour para un reembolso completo.
                  </p>
                </div>

                {/* Qué incluye */}
                <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <h4 className="text-xs font-medium text-blue-900 dark:text-blue-100 uppercase tracking-wide mb-2">
                    ✓ Qué incluye
                  </h4>
                  <ul className="text-xs text-blue-800 dark:text-blue-200 space-y-1">
                    <li>• Guía profesional</li>
                    <li>• Entrada a todos los sitios mencionados</li>
                    <li>• Seguro de viaje</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
