'use client';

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
import { Calendar, MapPin, Clock, Users } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

// Datos de ejemplo - reemplazar con llamada a API 🏷️ MAQUETADO
const mockBookings = [ // 🏷️ MAQUETADO
  {
    id: '1',
    activityName: 'City Tour por el Centro Histórico',
    date: '2025-11-15',
    time: '10:00',
    participants: 2,
    status: 'confirmed',
    location: 'Plaza Mayor',
    price: 50.0,
    image: '/placeholder-400x600.svg',
  },
  {
    id: '2',
    activityName: 'Degustación de Vinos',
    date: '2025-11-20',
    time: '18:00',
    participants: 4,
    status: 'pending',
    location: 'Bodega Valle del Sol',
    price: 120.0,
    image: '/placeholder-400x600.svg',
  },
];

const getStatusBadge = (status: string) => {
  const statusConfig = {
    confirmed: { label: 'Confirmada', variant: 'default' as const },
    pending: { label: 'Pendiente', variant: 'secondary' as const },
    cancelled: { label: 'Cancelada', variant: 'destructive' as const },
  };

  return (
    statusConfig[status as keyof typeof statusConfig] || statusConfig.pending
  );
};

export default function TouristBookingsPage() {
  return (
    <RouteGuard requiredRole="tourist">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h1 className="text-3xl font-bold tracking-tight">
              Mis Reservas
            </h1>
            {renderMockBadge()}
          </div>
          <p className="text-muted-foreground">
            Gestiona y visualiza todas tus reservas de actividades
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {mockBookings.map((booking) => {
            const statusInfo = getStatusBadge(booking.status);

            return (
              <Card
                key={booking.id}
                className="overflow-hidden hover:shadow-lg transition-shadow"
              >
                <div className="aspect-video relative bg-muted">
                  <Image
                    src={booking.image}
                    alt={booking.activityName}
                    fill
                    className="object-cover"
                  />
                </div>

                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg line-clamp-2">
                      {booking.activityName}
                    </CardTitle>
                    <Badge variant={statusInfo.variant}>
                      {statusInfo.label}
                    </Badge>
                  </div>
                  <CardDescription className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {booking.location}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>
                        {new Date(booking.date).toLocaleDateString('es-ES', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>{booking.time}</span>
                    </div>

                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>
                        {booking.participants}{' '}
                        {booking.participants === 1 ? 'persona' : 'personas'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm text-muted-foreground">
                        Total pagado:
                      </span>
                      <span className="text-lg font-bold">
                        ${booking.price.toFixed(2)}
                      </span>
                    </div>

                    <Button className="w-full" variant="outline">
                      Ver detalles
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {mockBookings.length === 0 && (
          <Card className="py-12">
            <CardContent className="text-center">
              <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No tienes reservas</h3>
              <p className="text-muted-foreground mb-4">
                Explora nuestras actividades y haz tu primera reserva
              </p>
              <Button asChild>
                <Link href="/activity">Ver actividades</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </RouteGuard>
  );
}
