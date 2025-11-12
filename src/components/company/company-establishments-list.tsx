'use client';

import type { CompanyEstablishment } from '@/types/company';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { MapPin, Star, MessageCircle, Building2, UtensilsCrossed, ArrowRight, Plane, Users } from 'lucide-react';
import { getEstablishmentRoute } from '@/lib/establishment-routes';

interface CompanyEstablishmentsListProps {
  establishments: CompanyEstablishment[];
}

export default function CompanyEstablishmentsList({ establishments }: CompanyEstablishmentsListProps) {
  const router = useRouter();

  const getTypeLabel = (type: string) => {
    return type === 'tours_agency' ? 'Agencia de Tours' : 'Restaurante';
  };

  const getTypeIcon = (type: string) => {
    return type === 'tours_agency' 
      ? <Plane className="w-3 h-3" /> 
      : <UtensilsCrossed className="w-3 h-3" />;
  };
  
  const getTypeColors = (type: string) => {
    return type === 'tours_agency' 
      ? {
          badge: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800',
          border: 'border-green-200 dark:border-green-800',
          hover: 'group-hover:border-green-300 dark:group-hover:border-green-700',
          gradient: 'from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20'
        }
      : {
          badge: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
          border: 'border-orange-200 dark:border-orange-800',
          hover: 'group-hover:border-orange-300 dark:group-hover:border-orange-700',
          gradient: 'from-orange-50 to-red-50 dark:from-orange-950/20 dark:to-red-950/20'
        };
  };

  const handleNavigate = (establishment: CompanyEstablishment) => {
    const route = getEstablishmentRoute(establishment.id, establishment.type, '/dashboard');
    router.push(route);
  };

  if (establishments.length === 0) {
    return (
      <Card className="p-8 lg:p-12 text-center bg-muted/20 border-dashed">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
            <Building2 className="w-8 h-8 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No se encontraron establecimientos
            </h3>
            <p className="text-sm text-muted-foreground">
              No hay establecimientos que coincidan con el filtro seleccionado.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
      {establishments.map((establishment, index) => {
        const colors = getTypeColors(establishment.type);
        return (
        <Card 
          key={establishment.uniqueKey || `${establishment.type}-${establishment.id}`}
          className={`group overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1 cursor-pointer animate-fadeIn border-2 ${colors.border} ${colors.hover}`}
          style={{ animationDelay: `${index * 100}ms` }}
          onClick={() => handleNavigate(establishment)}
        >
          {/* Image */}
          <div className="relative h-48 lg:h-56 overflow-hidden bg-muted">
            {establishment.image && establishment.image.trim() ? (
              <Image
                src={establishment.image}
                alt={establishment.name}
                fill
                className="object-cover transition-transform duration-300 group-hover:scale-110"
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = '/placeholder.svg';
                }}
              />
            ) : (
              <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${colors.gradient}`}>
                {establishment.type === 'tours_agency' ? (
                  <Plane className="w-16 h-16 text-green-400 dark:text-green-600" />
                ) : (
                  <UtensilsCrossed className="w-16 h-16 text-orange-400 dark:text-orange-600" />
                )}
              </div>
            )}
            
            {/* Type Badge - Más prominente */}
            <Badge 
              className={`absolute top-3 left-3 ${colors.badge} backdrop-blur-sm font-semibold text-xs px-3 py-1.5 shadow-lg`}
            >
              <span className="mr-1.5">{getTypeIcon(establishment.type)}</span>
              {getTypeLabel(establishment.type)}
            </Badge>
          </div>

          {/* Content */}
          <div className="p-4 lg:p-5 space-y-3">
            {/* Name */}
            <h3 className="text-lg font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
              {establishment.name}
            </h3>

            {/* Description */}
            <p className="text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem]">
              {establishment.description}
            </p>

            {/* Location */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="w-4 h-4 flex-shrink-0" />
              <span className="truncate">{establishment.city}, {establishment.country}</span>
            </div>

            {/* Rating and Reviews */}
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1">
                <Star className="w-4 h-4 fill-primary text-primary" />
                <span className="font-semibold text-foreground">{establishment.rating.toFixed(1)}</span>
              </div>
              <div className="flex items-center gap-1 text-muted-foreground">
                <MessageCircle className="w-4 h-4" />
                <span>{establishment.reviews} reseñas</span>
              </div>
            </div>

            {/* Action Button */}
            <Button 
              className="w-full mt-2 group/btn"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                handleNavigate(establishment);
              }}
            >
              Ver detalles
              <ArrowRight className="w-4 h-4 ml-2 transition-transform group-hover/btn:translate-x-1" />
            </Button>
          </div>
        </Card>
        );
      })}
    </div>
  );
}
