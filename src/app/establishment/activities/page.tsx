'use client';

import { RouteGuard } from '@/components/auth/route-guard';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  Calendar,
  Users,
  DollarSign,
  Star,
} from 'lucide-react';
import Image from 'next/image';

// Componente helper para badge de maquetado
const renderMockBadge = (label = 'Maquetado') => (
  <Badge className="border-dashed border-muted-foreground/40 bg-transparent text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
    {label}
  </Badge>
);

interface Activity {
  id: string;
  title: string;
  description: string;
  category: string;
  price: number;
  capacity: number;
  bookings: number;
  rating: number;
  status: 'active' | 'paused' | 'draft';
  image: string;
}

const mockActivity: Activity | null = {
  id: '1',
  title: 'City Tour Guiado',
  description: 'Tour completo por el centro histórico de Madrid',
  category: 'Tours',
  price: 25.0,
  capacity: 20,
  bookings: 45,
  rating: 4.8,
  status: 'active',
  image: '/placeholder-400x600.svg',
};

const getStatusBadge = (status: Activity['status']) => {
  const config = {
    active: { label: 'Activa', variant: 'default' as const },
    paused: { label: 'Pausada', variant: 'secondary' as const },
    draft: { label: 'Borrador', variant: 'outline' as const },
  };
  return config[status];
};

export default function EstablishmentActivitiesPage() {
  const activity = mockActivity;
  const statusConfig = activity ? getStatusBadge(activity.status) : null;

  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-4 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Nota:</span> las secciones etiquetadas como{' '}
          <span className="uppercase tracking-wider">maquetado</span> todavía muestran datos de ejemplo hasta conectar la API.
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Mi Actividad
            </h1>
            <p className="text-muted-foreground">
              Gestiona la experiencia principal de tu establecimiento.
            </p>
          </div>
          {activity ? (
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <Button variant="outline" className="gap-2">
                <Eye className="h-4 w-4" />
                Ver publicación
              </Button>
              <Button className="gap-2">
                <Edit2 className="h-4 w-4" />
                Editar actividad
              </Button>
            </div>
          ) : (
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Crear actividad
            </Button>
          )}
        </div>

        {activity ? (
          <Card className="overflow-hidden shadow-sm">
            <div className="absolute top-4 right-4 z-10">
              {renderMockBadge()}
            </div>
            <div className="md:flex">
              <div className="md:w-48 h-48 relative bg-muted">
                <Image
                  src={activity.image}
                  alt={activity.title}
                  fill
                  className="object-cover"
                />
              </div>

              <div className="flex-1 flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <CardTitle>{activity.title}</CardTitle>
                      <CardDescription className="mt-1">
                        {activity.description}
                      </CardDescription>
                    </div>
                    {statusConfig && (
                      <Badge variant={statusConfig.variant}>
                        {statusConfig.label}
                      </Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-3">
                  <div className="flex items-center gap-4 flex-wrap text-sm">
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      <span>${activity.price.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span>{activity.capacity} personas max</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>{activity.bookings} reservas</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span>{activity.rating}</span>
                    </div>
                  </div>
                </CardContent>

                <div className="px-6 pb-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" className="gap-2">
                    <Edit2 className="h-4 w-4" />
                    Editar
                  </Button>
                  <Button size="sm" variant="outline" className="gap-2">
                    <Eye className="h-4 w-4" />
                    Ver pública
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2 text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    Desactivar
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="py-12">
            <CardContent className="text-center">
              <Plus className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">Sin actividad creada</h3>
              <p className="text-muted-foreground mb-4">
                Crea la actividad de tu establecimiento para comenzar a recibir
                reservas.
              </p>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Crear actividad
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </RouteGuard>
  );
}

