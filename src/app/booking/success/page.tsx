'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { CheckCircle, Calendar, Clock, Users, Mail, Phone, CreditCard, MapPin, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { RestaurantReservationResponse } from '@/services/bookingService';

interface SuccessData {
  bookingId: string | number; // Puede ser string (mock) o number (real)
  reservationData?: RestaurantReservationResponse; // Datos completos de la reserva del backend
  restaurant: {
    id: number;
    title: string;
    description: string;
    imageUrl?: string;
  };
  date: string;
  time: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  guests: number;
  specialRequests: string;
  paymentDate: string;
  cardLastDigits: string;
}

function SuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [successData, setSuccessData] = useState<SuccessData | null>(null);

  useEffect(() => {
    const data = searchParams.get('data');
    if (data) {
      try {
        const parsed = JSON.parse(decodeURIComponent(data));
        setSuccessData(parsed);
      } catch (error) {
        console.error('Error al parsear datos de éxito:', error);
        router.push('/');
      }
    } else {
      router.push('/');
    }
  }, [searchParams, router]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatPaymentDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!successData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
        {/* Mensaje de éxito */}
        <div className="mb-8 text-center">
          <div className="mb-4 flex justify-center">
            <div className="rounded-full bg-green-100 p-3">
              <CheckCircle className="h-16 w-16 text-green-600" />
            </div>
          </div>
          <h1 className="mb-2 text-3xl font-bold text-foreground lg:text-4xl">
            ¡Reserva Confirmada!
          </h1>
          <p className="text-lg text-muted-foreground">
            Tu reserva ha sido procesada exitosamente
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Número de reserva: <span className="font-mono font-semibold text-foreground">{successData.bookingId}</span>
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Detalles de la Reserva */}
          <div className="lg:col-span-2 space-y-6">
            {/* Información del Restaurante */}
            <Card>
              <CardHeader>
                <CardTitle>Detalles del Restaurante</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4">
                  <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-lg">
                    <Image
                      src={successData.restaurant.imageUrl || '/placeholder.svg'}
                      alt={successData.restaurant.title}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-xl font-bold text-foreground mb-2">
                      {successData.restaurant.title}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {successData.restaurant.description}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Información de la Reserva */}
            <Card>
              <CardHeader>
                <CardTitle>Información de tu Reserva</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3">
                    <Calendar className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Fecha</p>
                      <p className="text-base font-semibold">{formatDate(successData.date)}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Hora</p>
                      <p className="text-base font-semibold">{successData.time}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Users className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Comensales</p>
                      <p className="text-base font-semibold">
                        {successData.guests} {successData.guests === 1 ? 'persona' : 'personas'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <CreditCard className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Método de pago</p>
                      <p className="text-base font-semibold">
                        Tarjeta •••• {successData.cardLastDigits}
                      </p>
                    </div>
                  </div>
                </div>

                {successData.specialRequests && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">
                        Solicitudes especiales
                      </p>
                      <p className="text-sm bg-muted p-3 rounded-lg">
                        {successData.specialRequests}
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Información del Cliente */}
            <Card>
              <CardHeader>
                <CardTitle>Datos del Reservante</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Nombre</p>
                      <p className="font-medium">
                        {successData.firstName} {successData.lastName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Mail className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="font-medium">{successData.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Phone className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Teléfono</p>
                      <p className="font-medium">{successData.phone}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Acciones Rápidas */}
          <div className="lg:col-span-1 space-y-6">
            {/* Confirmación enviada */}
            <Card className="bg-primary/5 border-primary/20">
              <CardHeader>
                <CardTitle className="text-base">Confirmación Enviada</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <Mail className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">Email de confirmación</p>
                      <p className="text-xs text-muted-foreground">
                        Enviado a {successData.email}
                      </p>
                    </div>
                  </div>
                  <Separator />
                  <p className="text-xs text-muted-foreground">
                    Fecha de pago: {formatPaymentDate(successData.paymentDate)}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Botones de acción */}
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => window.print()}
              >
                <Download className="mr-2 h-4 w-4" />
                Descargar Confirmación
              </Button>

              <Button
                variant="outline"
                className="w-full"
                onClick={() => router.push(`/restaurant/${successData.restaurant.id}`)}
              >
                <MapPin className="mr-2 h-4 w-4" />
                Ver Restaurante
              </Button>

              <Button
                className="w-full"
                onClick={() => router.push('/')}
              >
                Volver al Inicio
              </Button>
            </div>

            {/* Información importante */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Información Importante</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>
                    • Llega 10 minutos antes de tu reserva
                  </p>
                  <p>
                    • Puedes cancelar hasta 2 horas antes
                  </p>
                  <p>
                    • Trae tu número de reserva
                  </p>
                  <p>
                    • Si tienes alguna consulta, contacta al restaurante
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Mensaje final */}
        <Card className="mt-8 bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
          <CardContent className="py-6">
            <div className="text-center">
              <h3 className="font-semibold text-lg mb-2">
                ¡Gracias por tu reserva!
              </h3>
              <p className="text-muted-foreground">
                Esperamos que disfrutes de una experiencia inolvidable. 
                Si tienes alguna pregunta, no dudes en contactarnos.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
