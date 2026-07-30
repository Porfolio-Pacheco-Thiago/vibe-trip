'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { establishmentService, type ToursAgencyOut, type TourOut } from '@/services/establishmentService';
import { useAuth } from '@/contexts/auth-context';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { BackButton } from '@/components/shared';
import Image from 'next/image';
import Link from 'next/link';
import { Building2, MapPin, Users, Star, AlertCircle, Eye, Plus, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AgencyWithTours extends ToursAgencyOut {
  imageUrl?: string;
  tours?: TourOut[];
}

export default function MyAgenciesPage() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const [agencies, setAgencies] = useState<AgencyWithTours[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAgencies = async () => {
      if (authLoading) return;
      if (!token || user?.role !== 'company') {
        router.push('/auth/login');
        return;
      }

      try {
        setLoading(true);
        const ownerData = await establishmentService.getCurrentUser(token);
        const ownerAgencies = await establishmentService.getOwnerToursAgencies(ownerData.id);

        const agenciesWithTours = await Promise.all(
          ownerAgencies.map(async (agency) => {
            try {
              const images = await establishmentService.getToursAgencyImages(agency.id).catch(() => []);
              const tours = await establishmentService.getAgencyTours(agency.id).catch(() => []);

              return {
                ...agency,
                imageUrl: images.length > 0 ? establishmentService.getToursAgencyImageUrl(agency.id, images[0].id) : undefined,
                tours: tours.slice(0, 3),
                toursCount: tours.length,
              } as AgencyWithTours & { toursCount?: number };
            } catch (e) {
              return { ...agency, imageUrl: undefined, tours: [] } as AgencyWithTours;
            }
          })
        );

        setAgencies(agenciesWithTours);
      } catch (err) {
        console.error('Error loading agencies:', err);
        setError('Error al cargar las agencias');
      } finally {
        setLoading(false);
      }
    };

    fetchAgencies();
  }, [authLoading, token, user?.role, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <Skeleton className="h-10 w-48 mb-8" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1,2,3].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <BackButton />
          <Card className="p-8 mt-6 text-center bg-destructive/5 border-destructive/20">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-2">Error al cargar</h3>
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50/30 via-white to-emerald-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <BackButton />
        <div className="mt-6 mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-2">Mis Agencias y Tours</h1>
            <p className="text-muted-foreground dark:text-gray-300">Administrá tus agencias y gestiona sus tours</p>
          </div>
          <Button onClick={() => router.push('/company/establishments/create')} className="gap-2"><Plus className="w-4 h-4"/> Agregar Agencia</Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
          {agencies.map((agency) => (
            <Card key={agency.id} className="overflow-hidden hover:shadow-xl transition-all duration-300">
              <div className="relative h-44 bg-gradient-to-br from-cyan-50 to-teal-50">
                {agency.imageUrl ? (
                  <Image src={agency.imageUrl} alt={agency.title} fill className="object-cover" />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Building2 className="w-16 h-16 text-muted-foreground/30" />
                  </div>
                )}
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Link href={`/tours-agency/${agency.id}`} className="text-xl font-bold text-foreground hover:text-primary transition-colors">
                      {agency.title}
                    </Link>
                    <p className="text-muted-foreground text-sm mt-1 line-clamp-2">{agency.description}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-muted-foreground">{agency.tours?.length || 0} tours</div>
                    <div className="mt-2">
                      <Button size="sm" variant="outline" onClick={() => router.push(`/tours-agency/${agency.id}/profile/edit`)} className="gap-2">Editar</Button>
                    </div>
                  </div>
                </div>

                {agency.tours && agency.tours.length > 0 && (
                  <div className="mt-4 grid grid-cols-1 gap-3">
                    {agency.tours.map((tour) => (
                      <div key={tour.id} className="flex items-center justify-between border rounded p-3">
                        <div>
                          <Link href={`/tour/${tour.id}`} className="font-medium text-foreground hover:text-primary">{tour.title}</Link>
                          <div className="text-sm text-muted-foreground">{tour.capacity} pax · ${tour.price}</div>
                        </div>
                        <div>
                          <Button size="sm" variant="ghost" onClick={() => router.push(`/tour/${tour.id}`)}>
                            Ver
                            <ChevronRight className="w-4 h-4 ml-2" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    {agency.tours && agency.tours.length >= 3 && (
                      <div className="mt-2 text-right">
                        <Link href={`/tours-agency/${agency.id}`} className="text-sm text-primary font-medium">Ver todos los tours</Link>
                      </div>
                    )}
                  </div>
                )}

              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
