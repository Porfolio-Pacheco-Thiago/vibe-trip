'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { CreditCard, Lock, Calendar, Clock, Users, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { bookingService } from '@/services/bookingService';

interface BookingData {
  restaurant?: {
    id: number;
    title: string;
    description: string;
    imageUrl?: string;
  };
  tour?: {
    id: number;
    title: string;
    description: string;
    price: string;
    imageUrl?: string;
  };
  date: string;
  time: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  guests?: number; // Para restaurantes
  participants?: number; // Para tours
  specialRequests: string;
  isTour?: boolean; // Flag para identificar el tipo
  discount?: {
    points: number;
    discount: number;
    amount: number;
    subtotal: number;
    total: number;
  };
}

interface PaymentForm {
  cardNumber: string;
  cardName: string;
  expiryDate: string;
  cvv: string;
}

function PaymentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [bookingData, setBookingData] = useState<BookingData | null>(null);
  const [form, setForm] = useState<PaymentForm>({
    cardNumber: '',
    cardName: '',
    expiryDate: '',
    cvv: ''
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<PaymentForm>>({});

  useEffect(() => {
    const data = searchParams.get('data');
    console.log('[Payment] 🔍 Raw data from URL (first 100 chars):', data?.substring(0, 100));

    if (data) {
      try {
        const parsed = JSON.parse(decodeURIComponent(data));
        console.log('[Payment] 📦 Datos de reserva parseados completos:', parsed);
        console.log('[Payment] 🔎 Detalle de campos:', {
          restaurantId: parsed.restaurant?.id,
          date: parsed.date,
          dateType: typeof parsed.date,
          dateIncludesT: parsed.date?.includes('T'),
          time: parsed.time,
          timeType: typeof parsed.time,
          guests: parsed.guests,
          guestsType: typeof parsed.guests
        });
        setBookingData(parsed);
      } catch (error) {
        console.error('[Payment] ❌ Error al parsear datos de reserva:', error);
        toast({
          title: 'Error',
          description: 'No se pudieron cargar los datos de la reserva',
          variant: 'destructive'
        });
        router.push('/');
      }
    } else {
      console.warn('[Payment] ⚠️ No hay datos en la URL, redirigiendo...');
      router.push('/');
    }
  }, [searchParams, router, toast]);

  const formatCardNumber = (value: string) => {
    const cleaned = value.replace(/\s/g, '');
    const chunks = cleaned.match(/.{1,4}/g) || [];
    return chunks.join(' ').substr(0, 19); // 16 dígitos + 3 espacios
  };

  const formatExpiryDate = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length >= 2) {
      return `${cleaned.substr(0, 2)}/${cleaned.substr(2, 2)}`;
    }
    return cleaned;
  };

  const handleInputChange = (field: keyof PaymentForm, value: string) => {
    let formattedValue = value;

    if (field === 'cardNumber') {
      formattedValue = formatCardNumber(value.replace(/\D/g, ''));
    } else if (field === 'expiryDate') {
      formattedValue = formatExpiryDate(value);
    } else if (field === 'cvv') {
      formattedValue = value.replace(/\D/g, '').substr(0, 4);
    } else if (field === 'cardName') {
      formattedValue = value.toUpperCase();
    }

    setForm(prev => ({
      ...prev,
      [field]: formattedValue
    }));

    // Limpiar error del campo al escribir
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<PaymentForm> = {};

    // Validar número de tarjeta (16 dígitos)
    const cardNumberClean = form.cardNumber.replace(/\s/g, '');
    if (cardNumberClean.length !== 16) {
      newErrors.cardNumber = 'El número de tarjeta debe tener 16 dígitos';
    }

    // Validar nombre
    if (form.cardName.trim().length < 3) {
      newErrors.cardName = 'Ingresa el nombre como aparece en la tarjeta';
    }

    // Validar fecha de expiración
    const expiryParts = form.expiryDate.split('/');
    if (expiryParts.length !== 2 || expiryParts[0].length !== 2 || expiryParts[1].length !== 2) {
      newErrors.expiryDate = 'Formato inválido (MM/AA)';
    } else {
      const month = parseInt(expiryParts[0]);
      const year = parseInt('20' + expiryParts[1]);
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;

      if (month < 1 || month > 12) {
        newErrors.expiryDate = 'Mes inválido';
      } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
        newErrors.expiryDate = 'Tarjeta expirada';
      }
    }

    // Validar CVV (3-4 dígitos)
    if (form.cvv.length < 3 || form.cvv.length > 4) {
      newErrors.cvv = 'CVV inválido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast({
        title: 'Datos incompletos',
        description: 'Por favor verifica los datos de tu tarjeta',
        variant: 'destructive'
      });
      return;
    }

    if (!bookingData) {
      toast({
        title: 'Error',
        description: 'No se encontraron los datos de la reserva',
        variant: 'destructive'
      });
      return;
    }

    setLoading(true);

    try {
      console.log('[Payment] 💳 Iniciando proceso de pago...');
      console.log('[Payment] 📋 bookingData completo:', bookingData);

      // Formatear fecha correctamente a YYYY-MM-DD
      let formattedDate = bookingData.date;
      console.log('[Payment] 📅 Fecha original:', formattedDate, 'Type:', typeof formattedDate);

      if (bookingData.date.includes('T')) {
        // Si viene como timestamp, extraer solo la fecha
        formattedDate = bookingData.date.split('T')[0];
        console.log('[Payment] ✂️ Fecha extraída (split T):', formattedDate);
      }

      // Simular validación de pago (1 segundo)
      await new Promise(resolve => setTimeout(resolve, 1000));

      let reservation = null;

      // Si es un tour, usar el endpoint real
      if (bookingData.isTour && bookingData.tour) {
        console.log('[Payment] 🎫 Procesando reserva de TOUR...');
        console.log('[Payment] 🏛️ Tour ID:', bookingData.tour.id);

        // Preparar datos de la reserva en el formato del API
        const reservationRequest: any = {
          tour_id: bookingData.tour.id,
          reservation_date: formattedDate, // formato "YYYY-MM-DD"
          reservation_time: bookingData.time, // formato "HH:mm:ss"
          attendees: bookingData.participants || 1,
          first_name: bookingData.firstName,
          last_name: bookingData.lastName,
          email: bookingData.email,
          phone: bookingData.phone,
          special_requests: bookingData.specialRequests || ''
        };

        // Solo incluir gamification_points_used si hay puntos seleccionados (mayor a 0)
        if (bookingData.discount?.points && bookingData.discount.points > 0) {
          reservationRequest.gamification_points_used = bookingData.discount.points;
        }

        console.log('[Payment] 📤 Request final a enviar (tour):', JSON.stringify(reservationRequest, null, 2));
        console.log('[Payment] 🔐 Token disponible:', !!localStorage.getItem('access_token'));

        // Llamar al endpoint real para crear la reserva de tour
        reservation = await bookingService.createTourReservation(reservationRequest);

        console.log('[Payment] ✅ Reserva de tour creada exitosamente:', reservation);
        console.log('[Payment] 🆔 Reservation ID:', reservation.id);
      }
      // Si es un restaurante, usar el endpoint real
      else if (bookingData.restaurant) {
        console.log('[Payment] 🍽️ Procesando reserva de RESTAURANTE...');
        console.log('[Payment] 🏪 Restaurant ID:', bookingData.restaurant.id);

        // Preparar datos de la reserva en el formato del API
        const reservationRequest: any = {
          restaurant_id: bookingData.restaurant.id,
          reservation_date: formattedDate, // formato "YYYY-MM-DD"
          reservation_time: bookingData.time, // formato "HH:mm:ss"
          attendees: bookingData.guests || 1,
          first_name: bookingData.firstName,
          last_name: bookingData.lastName,
          email: bookingData.email,
          phone: bookingData.phone,
          special_requests: bookingData.specialRequests || ''
        };

        // Solo incluir gamification_points_used si hay puntos seleccionados (mayor a 0)
        if (bookingData.discount?.points && bookingData.discount.points > 0) {
          reservationRequest.gamification_points_used = bookingData.discount.points;
        }

        console.log('[Payment] 📤 Request final a enviar:', JSON.stringify(reservationRequest, null, 2));
        console.log('[Payment] 🔐 Token disponible:', !!localStorage.getItem('access_token'));

        // Llamar al endpoint real para crear la reserva
        reservation = await bookingService.createRestaurantReservation(reservationRequest);

        console.log('[Payment] ✅ Reserva de restaurante creada exitosamente:', reservation);
        console.log('[Payment] 🆔 Reservation ID:', reservation.id);
      }

      toast({
        title: '¡Pago exitoso!',
        description: 'Tu reserva ha sido confirmada'
      });

      // Calcular montos para el descuento si existe
      const numberOfPeople = bookingData.isTour ? (bookingData.participants || 1) : (bookingData.guests || 1);
      const subtotal = numberOfPeople * 1.00;
      let finalDiscount = bookingData.discount;

      // Si hay descuento, asegurar que tenga todos los campos calculados
      if (bookingData.discount && bookingData.discount.discount > 0) {
        const discountAmount = (subtotal * bookingData.discount.discount) / 100;
        const total = subtotal - discountAmount;
        
        finalDiscount = {
          points: bookingData.discount.points,
          discount: bookingData.discount.discount,
          amount: discountAmount,
          subtotal: subtotal,
          total: total
        };
      }

      // Preparar datos para la página de éxito
      const successPayload = {
        ...bookingData,
        discount: finalDiscount, // Usar el descuento con todos los campos calculados
        bookingId: reservation?.reservation_id || reservation?.id, // ID de la reserva del backend
        verificationCode: reservation?.verification_code, // Código de verificación
        reservationData: reservation, // Datos completos de la reserva
        paymentDate: new Date().toISOString(),
        cardLastDigits: form.cardNumber.replace(/\s/g, '').slice(-4)
      };

      console.log('[Payment] 📦 Success payload preparado:', successPayload);

      // Guardar en sessionStorage de forma SÍNCRONA
      const dataString = JSON.stringify(successPayload);
      sessionStorage.setItem('booking_success_data', dataString);
      console.log('[Payment] 💾 Datos guardados en sessionStorage (', dataString.length, 'chars)');
      
      // Verificar que se guardó correctamente
      const verification = sessionStorage.getItem('booking_success_data');
      console.log('[Payment] ✓ Verificación de guardado:', !!verification, verification ? verification.length : 0, 'chars');

      // Redirigir usando window.location para asegurar navegación completa
      console.log('[Payment] 🔀 Redirigiendo a success...');
      window.location.href = `/booking/success?from=payment&id=${reservation?.reservation_id || reservation?.id}`;
    } catch (error) {
      console.error('[Payment] ❌ Error COMPLETO al procesar pago:', error);
      console.error('[Payment] 💥 Error stack:', error instanceof Error ? error.stack : 'No stack available');
      console.error('[Payment] 📝 Error message:', error instanceof Error ? error.message : String(error));

      const errorMessage = error instanceof Error
        ? error.message
        : 'No se pudo procesar tu pago. Intenta nuevamente.';

      toast({
        title: 'Error en el pago',
        description: errorMessage,
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (!bookingData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
        <Button
          variant="ghost"
          onClick={() => router.back()}
          className="mb-6"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>

        <h1 className="mb-6 text-2xl font-bold text-foreground lg:text-3xl">
          Pago de Reserva
        </h1>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Formulario de Pago */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Lock className="h-5 w-5 text-green-600" />
                  <CardTitle>Pago Seguro</CardTitle>
                </div>
                <p className="text-sm text-muted-foreground">
                  Tus datos están protegidos con encriptación SSL
                </p>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Número de tarjeta */}
                  <div>
                    <Label htmlFor="cardNumber">Número de tarjeta *</Label>
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input
                        id="cardNumber"
                        value={form.cardNumber}
                        onChange={(e) => handleInputChange('cardNumber', e.target.value)}
                        placeholder="1234 5678 9012 3456"
                        className={`pl-10 ${errors.cardNumber ? 'border-red-500' : ''}`}
                        maxLength={19}
                        required
                      />
                    </div>
                    {errors.cardNumber && (
                      <p className="text-sm text-red-500 mt-1">{errors.cardNumber}</p>
                    )}
                  </div>

                  {/* Nombre en la tarjeta */}
                  <div>
                    <Label htmlFor="cardName">Nombre en la tarjeta *</Label>
                    <Input
                      id="cardName"
                      value={form.cardName}
                      onChange={(e) => handleInputChange('cardName', e.target.value)}
                      placeholder="JUAN PEREZ"
                      className={errors.cardName ? 'border-red-500' : ''}
                      required
                    />
                    {errors.cardName && (
                      <p className="text-sm text-red-500 mt-1">{errors.cardName}</p>
                    )}
                  </div>

                  {/* Fecha de expiración y CVV */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="expiryDate">Fecha de expiración *</Label>
                      <Input
                        id="expiryDate"
                        value={form.expiryDate}
                        onChange={(e) => handleInputChange('expiryDate', e.target.value)}
                        placeholder="MM/AA"
                        className={errors.expiryDate ? 'border-red-500' : ''}
                        maxLength={5}
                        required
                      />
                      {errors.expiryDate && (
                        <p className="text-sm text-red-500 mt-1">{errors.expiryDate}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="cvv">CVV *</Label>
                      <Input
                        id="cvv"
                        type="password"
                        value={form.cvv}
                        onChange={(e) => handleInputChange('cvv', e.target.value)}
                        placeholder="123"
                        className={errors.cvv ? 'border-red-500' : ''}
                        maxLength={4}
                        required
                      />
                      {errors.cvv && (
                        <p className="text-sm text-red-500 mt-1">{errors.cvv}</p>
                      )}
                    </div>
                  </div>

                  <Separator />

                  {/* Información de seguridad */}
                  <div className="bg-muted p-4 rounded-lg">
                    <div className="flex items-start gap-3">
                      <Lock className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-medium text-sm mb-1">
                          Tu información está segura
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          Este es un entorno de prueba. No se realizará ningún cargo real a tu tarjeta.
                        </p>
                      </div>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 text-base font-semibold lg:h-14 lg:text-lg"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                        Procesando pago...
                      </>
                    ) : (
                      <>
                        <Lock className="mr-2 h-5 w-5" />
                        Pagar Ahora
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
                <CardTitle>Resumen</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Restaurante o Tour */}
                <div className="flex gap-3">
                  <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md">
                    <Image
                      src={
                        bookingData.isTour
                          ? (bookingData.tour?.imageUrl || '/placeholder.svg')
                          : (bookingData.restaurant?.imageUrl || '/placeholder.svg')
                      }
                      alt={
                        bookingData.isTour
                          ? (bookingData.tour?.title || 'Tour')
                          : (bookingData.restaurant?.title || 'Restaurante')
                      }
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground text-sm">
                      {bookingData.isTour ? bookingData.tour?.title : bookingData.restaurant?.title}
                    </h3>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {bookingData.isTour ? bookingData.tour?.description : bookingData.restaurant?.description}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Detalles */}
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="font-medium">Fecha</p>
                      <p className="text-muted-foreground">{formatDate(bookingData.date)}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="font-medium">Hora</p>
                      <p className="text-muted-foreground">{bookingData.time}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Users className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="font-medium">
                        {bookingData.isTour ? 'Participantes' : 'Comensales'}
                      </p>
                      <p className="text-muted-foreground">
                        {bookingData.isTour ? bookingData.participants : bookingData.guests}{' '}
                        {(bookingData.isTour ? bookingData.participants : bookingData.guests) === 1 ? 'persona' : 'personas'}
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Precio para tours y restaurantes */}
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Precio por persona:</span>
                    <span className="font-medium">$1.00 USD</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Cantidad:</span>
                    <span className="font-medium">
                      × {bookingData.isTour ? (bookingData.participants || 1) : (bookingData.guests || 1)}
                    </span>
                  </div>

                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Total a Pagar Ahora:</span>
                    <span className="text-lg font-bold text-primary">
                      ${(bookingData.isTour ? (bookingData.participants || 1) : (bookingData.guests || 1)).toFixed(2)} USD
                    </span>
                  </div>


                  <div className="p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <p className="text-xs text-blue-800 dark:text-blue-200">
                      💡 Este monto se descontará de tu consumo total en el {bookingData.isTour ? 'tour' : 'restaurante'}
                    </p>
                  </div>

                  {bookingData.discount && bookingData.discount.discount > 0 && (
                    <div className="px-3 py-2 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded">
                      <p className="text-xs text-green-700 dark:text-green-300">
                        ✨ <strong>{bookingData.discount.discount}% de descuento</strong> se aplicará sobre tus consumos en el {bookingData.isTour ? 'tour' : 'restaurante'}
                      </p>
                    </div>
                  )}
                </div>

                <Separator />

                {/* Información del cliente */}
                <div className="space-y-1 text-sm">
                  <p className="font-medium">A nombre de:</p>
                  <p className="text-muted-foreground">
                    {bookingData.firstName} {bookingData.lastName}
                  </p>
                  <p className="text-muted-foreground">{bookingData.email}</p>
                  <p className="text-muted-foreground">{bookingData.phone}</p>
                </div>

                {bookingData.specialRequests && (
                  <>
                    <Separator />
                    <div className="space-y-1 text-sm">
                      <p className="font-medium">Solicitudes especiales:</p>
                      <p className="text-muted-foreground">{bookingData.specialRequests}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <PaymentContent />
    </Suspense>
  );
}
