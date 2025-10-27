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

const mockActivities: Activity[] = [
  {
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
  },
  {
    id: '2',
    title: 'Degustación de Vinos',
    description: 'Experiencia de cata de vinos españoles premium',
    category: 'Gastronomía',
    price: 30.0,
    capacity: 15,
    bookings: 38,
    rating: 4.9,
    status: 'active',
    image: '/placeholder-400x600.svg',
  },
  {
    id: '3',
    title: 'Senderismo en la Montaña',
    description: 'Ruta de senderismo de nivel medio',
    category: 'Deportes',
    price: 20.0,
    capacity: 12,
    bookings: 32,
    rating: 4.7,
    status: 'active',
    image: '/placeholder-400x600.svg',
  },
];

const getStatusBadge = (status: Activity['status']) => {
  const config = {
    active: { label: 'Activa', variant: 'default' as const },
    paused: { label: 'Pausada', variant: 'secondary' as const },
    draft: { label: 'Borrador', variant: 'outline' as const },
  };
  return config[status];
};

export default function EstablishmentActivitiesPage() {
  return (
    <RouteGuard requiredRole="establishment">
      <div className="container mx-auto py-8 px-4">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">
              Mis Actividades
            </h1>
            <p className="text-muted-foreground">
              Gestiona todas tus actividades y ofertas
            </p>
          </div>
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            Nueva Actividad
          </Button>
        </div>

        <div className="grid gap-6">
          {mockActivities.map((activity) => {
            const statusConfig = getStatusBadge(activity.status);

            return (
              <Card
                key={activity.id}
                className="overflow-hidden hover:shadow-lg transition-shadow"
              >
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
                        <Badge variant={statusConfig.variant}>
                          {statusConfig.label}
                        </Badge>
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

                    <div className="px-6 pb-4 flex gap-2">
                      <Button size="sm" variant="outline" className="gap-2">
                        <Eye className="h-4 w-4" />
                        Ver
                      </Button>
                      <Button size="sm" variant="outline" className="gap-2">
                        <Edit2 className="h-4 w-4" />
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-2 text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                        Eliminar
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {mockActivities.length === 0 && (
          <Card className="py-12">
            <CardContent className="text-center">
              <Plus className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">Sin actividades</h3>
              <p className="text-muted-foreground mb-4">
                Crea tu primera actividad para comenzar a recibir reservas
              </p>
              <Button>Crear Actividad</Button>
            </CardContent>
          </Card>
        )}
      </div>
    </RouteGuard>
  );
}
