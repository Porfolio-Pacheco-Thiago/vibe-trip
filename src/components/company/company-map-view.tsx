'use client';

import type { CompanyEstablishment } from '@/types/company';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogTrigger, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Maximize2, X, MapPin, Star, Building2, UtensilsCrossed } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getEstablishmentRoute } from '@/lib/establishment-routes';

// Fix Leaflet default icon
declare let window: any;
if (typeof window !== 'undefined' && L.Icon.Default) {
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.3/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.9.3/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.3/dist/images/marker-shadow.png',
  });
}

interface CompanyMapViewProps {
  establishments: CompanyEstablishment[];
  ownerLocation?: {
    latitude: number;
    longitude: number;
    name: string;
  } | null;
}

export default function CompanyMapView({ establishments, ownerLocation }: CompanyMapViewProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);

  // Calculate center point of all establishments and owner location
  const centerCoords = useMemo(() => {
    const points = [...establishments.map(e => ({ lat: e.coordinates.lat, lng: e.coordinates.lng }))];
    
    // Add owner location if it exists
    if (ownerLocation && ownerLocation.latitude && ownerLocation.longitude) {
      points.push({ lat: ownerLocation.latitude, lng: ownerLocation.longitude });
    }
    
    if (points.length === 0) {
      return { lat: -34.6037389, lng: -58.3815704 }; // Buenos Aires default
    }

    const avgLat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
    const avgLng = points.reduce((sum, p) => sum + p.lng, 0) / points.length;
    
    return { lat: avgLat, lng: avgLng };
  }, [establishments, ownerLocation]);

  // Calculate appropriate zoom level based on establishment spread
  const initialZoom = useMemo(() => {
    if (establishments.length <= 1) return 13;
    
    const lats = establishments.map(e => e.coordinates.lat);
    const lngs = establishments.map(e => e.coordinates.lng);
    
    const latSpread = Math.max(...lats) - Math.min(...lats);
    const lngSpread = Math.max(...lngs) - Math.min(...lngs);
    const maxSpread = Math.max(latSpread, lngSpread);
    
    // Adjust zoom based on spread
    if (maxSpread > 5) return 6;
    if (maxSpread > 2) return 8;
    if (maxSpread > 1) return 10;
    if (maxSpread > 0.5) return 11;
    return 12;
  }, [establishments]);

  const getTypeLabel = (type: string) => {
    if (type === 'tour') return 'Tour';
    return type === 'tours_agency' ? 'Agencia de tours' : 'Establecimiento gastronómico';
  };

  const getTypeIcon = (type: string) => {
    if (type === 'tour') return <Building2 className="w-3 h-3" />;
    return type === 'tours_agency' 
      ? <Building2 className="w-3 h-3" /> 
      : <UtensilsCrossed className="w-3 h-3" />;
  };

  const handleEstablishmentClick = (establishment: CompanyEstablishment) => {
    const route = getEstablishmentRoute(establishment.id, establishment.type, '/dashboard');
    router.push(route);
  };  // Reusable map component
  const MapView = useMemo(() => {
    return function MapViewImpl(props: { height?: string; zoom?: number }) {
      return (
        <MapContainer
          center={[centerCoords.lat, centerCoords.lng]}
          zoom={props.zoom || initialZoom}
          style={{ height: props.height || '100%', width: '100%' }}
          className="z-0 rounded-lg"
          scrollWheelZoom={true}
          dragging={true}
          zoomControl={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          {/* Owner Location Marker */}
          {ownerLocation && ownerLocation.latitude && ownerLocation.longitude && (
            <Marker
              key="owner-location"
              position={[ownerLocation.latitude, ownerLocation.longitude]}
              icon={L.divIcon({
                className: 'custom-div-icon',
                html: `<div style="background-color: #30cfcf; width: 32px; height: 32px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 7h10"/><path d="M7 12h10"/><path d="M7 17h10"/></svg>
                </div>`,
                iconSize: [32, 32],
                iconAnchor: [16, 16],
              })}
            >
              <Popup className="custom-popup">
                <div className="p-2 min-w-[200px]">
                  <div className="mb-2">
                    <Badge className="mb-2 bg-primary">
                      <Building2 className="w-3 h-3 mr-1" />
                      Sede de la empresa
                    </Badge>
                  </div>
                  
                  <h3 className="font-semibold text-sm mb-1 text-foreground">
                    {ownerLocation.name}
                  </h3>
                  
                  <p className="text-xs text-muted-foreground">
                    Ubicación principal de la empresa
                  </p>
                </div>
              </Popup>
            </Marker>
          )}
          
          {/* Establishment Markers */}
          {establishments.map((establishment) => {
            // Determinar color según tipo
            let markerColor;
            let badgeBg;
            
            if (establishment.type === 'restaurant') {
              markerColor = '#f97316'; // orange-500
              badgeBg = 'bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 text-white';
            } else if (establishment.type === 'tour') {
              markerColor = '#4ade80'; // green-400 (lighter green for tours)
              badgeBg = 'bg-gradient-to-r from-green-400 to-emerald-400 text-white';
            } else {
              markerColor = '#10b981'; // green-500 (darker green for tour agencies)
              badgeBg = 'bg-gradient-to-r from-green-500 to-emerald-500 text-white';
            }
            
            return (
              <Marker
                key={establishment.uniqueKey || `${establishment.type}-${establishment.id}`}
                position={[establishment.coordinates.lat, establishment.coordinates.lng]}
                icon={L.divIcon({
                  className: 'custom-div-icon',
                  html: `<div style="background-color: ${markerColor}; width: 28px; height: 28px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; cursor: pointer;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      ${establishment.type === 'restaurant' 
                        ? '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>'
                        : '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'
                      }
                    </svg>
                  </div>`,
                  iconSize: [28, 28],
                  iconAnchor: [14, 14],
                })}
              >
                <Popup className="custom-popup">
                  <div className="p-2 min-w-[200px]">
                    <div className="mb-2">
                      <Badge className={`${badgeBg} border-0 mb-2`}>
                        {getTypeIcon(establishment.type)}
                        <span className="ml-1">{getTypeLabel(establishment.type)}</span>
                      </Badge>
                    </div>
                  
                  <h3 className="font-semibold text-sm mb-1 text-foreground">
                    {establishment.name}
                  </h3>
                  
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                    <MapPin className="w-3 h-3" />
                    <span>{establishment.city}, {establishment.country}</span>
                  </div>
                  
                  <div className="flex items-center gap-1 text-xs mb-3">
                    <Star className="w-3 h-3 fill-primary text-primary" />
                    <span className="font-semibold">{establishment.rating.toFixed(1)}</span>
                    <span className="text-muted-foreground">({establishment.reviews} reseñas)</span>
                  </div>
                  
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => handleEstablishmentClick(establishment)}
                  >
                    Ver detalles
                  </Button>
                </div>
              </Popup>
            </Marker>
            );
          })}
        </MapContainer>
      );
    };
  }, [centerCoords, initialZoom, establishments]);

  // Show message only if there are no establishments AND no owner location
  if (establishments.length === 0 && !ownerLocation) {
    return (
      <div className="h-96 w-full rounded-lg border border-dashed border-border bg-muted/20 flex items-center justify-center">
        <div className="text-center">
          <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            No hay ubicaciones para mostrar en el mapa
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="relative h-96 lg:h-[500px] w-full rounded-lg overflow-hidden border border-border shadow-lg">
        {/* Expand button */}
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          {!modalOpen && (
            <DialogTrigger asChild>
              <button
                type="button"
                className="absolute top-3 right-3 z-10 flex items-center gap-1.5 rounded-lg bg-background/90 px-3 py-2 text-xs font-medium shadow-md hover:bg-background border border-border transition-colors backdrop-blur-sm"
                title="Ampliar mapa"
              >
                <Maximize2 className="h-4 w-4" />
                <span>Ampliar mapa</span>
              </button>
            </DialogTrigger>
          )}

          {/* Modal with expanded map */}
          <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] flex flex-col p-0 bg-transparent border-none shadow-none gap-0">
            <DialogTitle className="sr-only">Mapa de establecimientos expandido</DialogTitle>
            <div className="flex-1 min-h-[600px] relative rounded-lg overflow-hidden bg-background border border-border shadow-2xl">
              <MapView height="100%" zoom={initialZoom} />

              {/* Info overlay in modal */}
              <div className="absolute bottom-6 left-6 right-6 rounded-lg bg-background/95 px-4 py-3 backdrop-blur-sm z-[1000] shadow-xl border border-border">
                <div className="font-semibold text-foreground text-base">
                  Mostrando {establishments.length} establecimiento{establishments.length !== 1 ? 's' : ''}
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  Haz clic en los marcadores para ver más detalles
                </div>
              </div>

              {/* Close button in modal */}
              <button
                onClick={() => setModalOpen(false)}
                className="absolute top-4 right-4 z-[1001] flex items-center gap-2 rounded-lg bg-background/90 px-4 py-2 text-sm font-medium shadow-lg hover:bg-background border border-border transition-colors backdrop-blur-sm"
              >
                <X className="h-4 w-4" />
                Cerrar
              </button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Main map (preview) */}
        <MapView />

        {/* Info overlay - only visible when modal is closed */}
        {!modalOpen && (
          <div className="absolute bottom-4 left-4 right-4 rounded-lg bg-background/95 px-4 py-3 text-sm backdrop-blur-sm z-10 shadow-lg border border-border">
            <div className="font-medium text-foreground">
              {establishments.length} establecimiento{establishments.length !== 1 ? 's' : ''} en el mapa
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              Haz clic en los marcadores para más información
            </div>
          </div>
        )}
      </div>
    </>
  );
}
