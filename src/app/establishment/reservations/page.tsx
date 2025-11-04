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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Calendar,
  Clock,
  Users,
  Mail,
  Phone,
  CheckCircle,
  XCircle,
  AlertCircle,
} from 'lucide-react';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

// Datos de ejemplo - reemplazar con llamada a API 🏷️ MAQUETADO
const mockReservations = {
  pending: [ // 🏷️ MAQUETADO
    {
      id: '1',
      activityName: 'City Tour Guiado',
      customerName: 'Juan Pérez',
      customerEmail: 'juan@example.com',
      customerPhone: '+34 612 345 678',
      date: '2025-11-15',
      time: '10:00',
      participants: 2,
      status: 'pending',
      totalPrice: 50.0,
    },
    {
      id: '2',
      activityName: 'Degustación de Vinos',
      customerName: 'María García',
      customerEmail: 'maria@example.com',
      customerPhone: '+34 623 456 789',
      date: '2025-11-18',
      time: '18:00',
      participants: 4,
      status: 'pending',
      totalPrice: 120.0,
    },
  ],
  confirmed: [ // 🏷️ MAQUETADO
    {
      id: '3',
      activityName: 'Tour Gastronómico',
      customerName: 'Carlos López',
      customerEmail: 'carlos@example.com',
      customerPhone: '+34 634 567 890',
      date: '2025-11-12',
      time: '14:00',
      participants: 3,
      status: 'confirmed',
      totalPrice: 90.0,
    },
  ],
  completed: [ // 🏷️ MAQUETADO
    {
      id: '4',
      activityName: 'Senderismo en la Montaña',
      customerName: 'Ana Martínez',
      customerEmail: 'ana@example.com',
      customerPhone: '+34 645 678 901',
      date: '2025-10-20',
      time: '08:00',
      participants: 2,
      status: 'completed',
      totalPrice: 60.0,
    },
  ],
};

const getStatusConfig = (status: string) => {
  const configs = {
    pending: {
      label: 'Pendiente',
      variant: 'secondary' as const,
      icon: AlertCircle,
      color: 'text-yellow-500',
    },
    confirmed: {
      label: 'Confirmada',
      variant: 'default' as const,
      icon: CheckCircle,
      color: 'text-green-500',
    },
    completed: {
      label: 'Completada',
      variant: 'outline' as const,
      icon: CheckCircle,
      color: 'text-blue-500',
    },
    cancelled: {
      label: 'Cancelada',
      variant: 'destructive' as const,
      icon: XCircle,
      color: 'text-red-500',
    },
  };

  return configs[status as keyof typeof configs] || configs.pending;
};

function ReservationCard({
  reservation,
}: {
  reservation: (typeof mockReservations.pending)[0];
}) {
  const statusConfig = getStatusConfig(reservation.status);
  const StatusIcon = statusConfig.icon;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1">
            <CardTitle className="text-lg">
              {reservation.activityName}
            </CardTitle>
            <CardDescription>{reservation.customerName}</CardDescription>
          </div>
          <Badge variant={statusConfig.variant} className="shrink-0">
            <StatusIcon className="h-3 w-3 mr-1" />
            {statusConfig.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>
              {new Date(reservation.date).toLocaleDateString('es-ES', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>

          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>{reservation.time}</span>
          </div>

          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4" />
            <span>
              {reservation.participants}{' '}
              {reservation.participants === 1 ? 'persona' : 'personas'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="h-4 w-4" />
            <span className="truncate">{reservation.customerEmail}</span>
          </div>

          <div className="flex items-center gap-2 text-muted-foreground">
            <Phone className="h-4 w-4" />
            <span>{reservation.customerPhone}</span>
          </div>
        </div>

        <div className="pt-3 border-t">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted-foreground">Total:</span>
            <span className="text-xl font-bold">
              ${reservation.totalPrice.toFixed(2)}
            </span>
          </div>

          {reservation.status === 'pending' && (
            <div className="flex gap-2">
              <Button className="flex-1" size="sm">
                Confirmar
              </Button>
              <Button className="flex-1" size="sm" variant="outline">
                Rechazar
              </Button>
            </div>
          )}

          {reservation.status === 'confirmed' && (
            <Button className="w-full" size="sm" variant="outline">
              Ver detalles
            </Button>
          )}

          {reservation.status === 'completed' && (
            <Button className="w-full" size="sm" variant="outline">
              Ver historial
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function EstablishmentReservationsPage() {
  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
          <span className="uppercase tracking-wider">maquetado</span> todavía muestran datos de ejemplo hasta conectar la API.
        </div>
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Reservas</h1>
          <p className="text-muted-foreground">
            Gestiona las reservas de tus actividades
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card className="relative">
            <div className="absolute top-3 right-3">
              {renderMockBadge()}
            </div>
            <CardHeader className="pb-2">
              <CardDescription>Pendientes</CardDescription>
              <CardTitle className="text-3xl">
                {mockReservations.pending.length}
              </CardTitle>
            </CardHeader>
          </Card>

          <Card className="relative">
            <div className="absolute top-3 right-3">
              {renderMockBadge()}
            </div>
            <CardHeader className="pb-2">
              <CardDescription>Confirmadas</CardDescription>
              <CardTitle className="text-3xl">
                {mockReservations.confirmed.length}
              </CardTitle>
            </CardHeader>
          </Card>

          <Card className="relative">
            <div className="absolute top-3 right-3">
              {renderMockBadge()}
            </div>
            <CardHeader className="pb-2">
              <CardDescription>Completadas</CardDescription>
              <CardTitle className="text-3xl">
                {mockReservations.completed.length}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Reservations Tabs */}
        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="pending">
              Pendientes ({mockReservations.pending.length})
            </TabsTrigger>
            <TabsTrigger value="confirmed">
              Confirmadas ({mockReservations.confirmed.length})
            </TabsTrigger>
            <TabsTrigger value="completed">
              Completadas ({mockReservations.completed.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-4">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {mockReservations.pending.map((reservation) => (
                <ReservationCard
                  key={reservation.id}
                  reservation={reservation}
                />
              ))}
            </div>
            {mockReservations.pending.length === 0 && (
              <Card className="py-12">
                <CardContent className="text-center">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">
                    No hay reservas pendientes
                  </h3>
                  <p className="text-muted-foreground">
                    Las nuevas reservas aparecerán aquí
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="confirmed" className="space-y-4">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {mockReservations.confirmed.map((reservation) => (
                <ReservationCard
                  key={reservation.id}
                  reservation={reservation}
                />
              ))}
            </div>
            {mockReservations.confirmed.length === 0 && (
              <Card className="py-12">
                <CardContent className="text-center">
                  <CheckCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">
                    No hay reservas confirmadas
                  </h3>
                  <p className="text-muted-foreground">
                    Las reservas confirmadas aparecerán aquí
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {mockReservations.completed.map((reservation) => (
                <ReservationCard
                  key={reservation.id}
                  reservation={reservation}
                />
              ))}
            </div>
            {mockReservations.completed.length === 0 && (
              <Card className="py-12">
                <CardContent className="text-center">
                  <CheckCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">
                    No hay reservas completadas
                  </h3>
                  <p className="text-muted-foreground">
                    Las reservas completadas aparecerán aquí
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </RouteGuard>
  );
}
