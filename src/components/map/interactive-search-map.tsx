'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { MapContainer, TileLayer, Marker, Popup, Rectangle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, Maximize2, Navigation, Trash2, UtensilsCrossed, Compass, Star, MapPin as MapPinIcon, ExternalLink } from 'lucide-react';
import type { AppActivity } from '@/services/activityService';
import type { EstablishmentOut } from '@/services/establishmentService';

// Helper function to determine establishment type
const getEstablishmentType = (establishment: EstablishmentOut): 'restaurant' | 'tour' => {
  // Check type field
  if ('type' in establishment) {
    const type = (establishment as any).type;
    if (type === 'restaurant') return 'restaurant';
    if (type === 'tour' || type === 'tours_agency') return 'tour';
  }
  
  // Check if it has restaurant-specific fields
  if ('cuisine_type' in establishment || 'opening_hours' in establishment) {
    return 'restaurant';
  }
  
  // Check if it has tour-specific fields
  if ('duration' in establishment || 'max_capacity' in establishment || 'price' in establishment) {
    return 'tour';
  }
  
  // Default to restaurant
  return 'restaurant';
};

// Function to create custom icon based on establishment type (same as owner maps)
const createEstablishmentIcon = (type: 'restaurant' | 'tour') => {
  const markerColor = type === 'restaurant' ? '#f97316' : '#4ade80'; // orange-500 for restaurants, green-400 for tours
  const svgPath = type === 'restaurant'
    ? '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>' // Utensils
    : '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'; // Plane
  
  return L.divIcon({
    className: 'custom-div-icon',
    html: `<div style="background-color: ${markerColor}; width: 32px; height: 32px; border-radius: 50%; border: 3px solid white; box-shadow: 0 3px 10px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; cursor: pointer;">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        ${svgPath}
      </svg>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

interface InteractiveSearchMapProps {
  establishments: EstablishmentOut[];
  activities: AppActivity[];
  onBoundsChange?: (bounds: Bounds | null) => void;
  onClose: () => void;
}

// Componente para dibujar el rectángulo de selección
function SelectionTool({ 
  onBoundsChange, 
  selectionMode, 
  setSelectionMode 
}: { 
  onBoundsChange: (bounds: Bounds | null) => void;
  selectionMode: boolean;
  setSelectionMode: (mode: boolean) => void;
}) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<L.LatLng | null>(null);
  const [endPoint, setEndPoint] = useState<L.LatLng | null>(null);
  const [selectedBounds, setSelectedBounds] = useState<Bounds | null>(null);

  const map = useMapEvents({
    mousedown: (e) => {
      if (selectionMode) {
        // Prevenir el arrastre del mapa cuando estamos en modo selección
        map.dragging.disable();
        setIsDrawing(true);
        setStartPoint(e.latlng);
        setEndPoint(e.latlng);
      }
    },
    mousemove: (e) => {
      if (isDrawing && startPoint && selectionMode) {
        setEndPoint(e.latlng);
      }
    },
    mouseup: (e) => {
      if (isDrawing && startPoint && selectionMode) {
        setIsDrawing(false);
        map.dragging.enable();
        const bounds: Bounds = {
          north: Math.max(startPoint.lat, e.latlng.lat),
          south: Math.min(startPoint.lat, e.latlng.lat),
          east: Math.max(startPoint.lng, e.latlng.lng),
          west: Math.min(startPoint.lng, e.latlng.lng),
        };
        setSelectedBounds(bounds);
        onBoundsChange(bounds);
        // Desactivar el modo selección después de dibujar
        setSelectionMode(false);
      }
    },
  });

  const clearSelection = () => {
    setStartPoint(null);
    setEndPoint(null);
    setSelectedBounds(null);
    onBoundsChange(null);
  };

  const rectangleBounds: [[number, number], [number, number]] | null = 
    startPoint && endPoint
      ? [
          [startPoint.lat, startPoint.lng],
          [endPoint.lat, endPoint.lng],
        ]
      : null;

  return (
    <>
      {rectangleBounds && (
        <Rectangle
          bounds={rectangleBounds}
          pathOptions={{
            color: '#3B82F6',
            weight: 2,
            fillColor: '#3B82F6',
            fillOpacity: 0.1,
          }}
        />
      )}
      {selectedBounds && (
        <div className="leaflet-top leaflet-right" style={{ marginTop: '80px', marginRight: '10px' }}>
          <div className="leaflet-control leaflet-bar bg-white p-2 rounded-lg shadow-lg">
            <Button
              size="sm"
              variant="outline"
              onClick={clearSelection}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Limpiar selección
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

// Componente para centrar el mapa
function FitBounds({ establishments }: { establishments: EstablishmentOut[] }) {
  const map = useMap();

  useEffect(() => {
    if (establishments.length > 0) {
      const bounds = establishments
        .filter(e => e.latitude && e.longitude && e.latitude !== 0 && e.longitude !== 0)
        .map(e => [e.latitude!, e.longitude!] as [number, number]);
      
      if (bounds.length > 0) {
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }, [establishments, map]);

  return null;
}

export default function InteractiveSearchMap({
  establishments,
  activities,
  onBoundsChange,
  onClose,
}: InteractiveSearchMapProps) {
  const router = useRouter();
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);

  // Función para navegar al detalle del establecimiento
  const handleEstablishmentClick = (establishment: EstablishmentOut, estType: 'restaurant' | 'tour') => {
    const id = establishment.id;
    if (estType === 'restaurant') {
      router.push(`/restaurant/${id}`);
    } else {
      // Para tours, necesitamos verificar si es un tour o una agencia
      if ((establishment as any).type === 'tours_agency') {
        router.push(`/tours-agency/${id}`);
      } else {
        router.push(`/tour/${id}`);
      }
    }
  };

  // Debug: Ver qué establecimientos tienen coordenadas
  useEffect(() => {
    console.log('🗺️ Total establishments:', establishments.length);
    console.log('🎯 Total activities:', activities.length);
    const withCoords = establishments.filter(e => 
      e.latitude && 
      e.longitude && 
      e.latitude !== 0 && 
      e.longitude !== 0
    );
    console.log('📍 Establishments with valid coordinates:', withCoords.length);
    if (withCoords.length > 0) {
      console.log('📍 First establishment coords:', {
        name: withCoords[0].name,
        lat: withCoords[0].latitude,
        lng: withCoords[0].longitude
      });
    }
  }, [establishments, activities]);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          console.log('✅ Ubicación obtenida:', position.coords.latitude, position.coords.longitude);
          setUserLocation([position.coords.latitude, position.coords.longitude]);
        },
        (error) => {
          console.error('❌ Error obteniendo ubicación:', error);
          console.error('Error code:', error.code);
          console.error('Error message:', error.message);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    } else {
      console.error('❌ Geolocalización no soportada por el navegador');
    }
  };

  // Calcular centro por defecto - buscar primer establecimiento con coordenadas válidas
  const defaultCenter: [number, number] = useMemo(() => {
    const validEstablishment = establishments.find(e => 
      e.latitude && 
      e.longitude && 
      e.latitude !== 0 && 
      e.longitude !== 0
    );
    
    if (validEstablishment) {
      console.log('🎯 Centrando mapa en establecimiento:', validEstablishment.name);
      return [validEstablishment.latitude!, validEstablishment.longitude!];
    }
    
    console.log('🎯 Centrando mapa en Obelisco de Buenos Aires (sin establecimientos con coordenadas)');
    return [-34.6037, -58.3816]; // Obelisco de Buenos Aires por defecto
  }, [establishments]);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm">
      <div className="h-full w-full p-4 md:p-8">
        <div className="h-full bg-white dark:bg-gray-900 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          {/* Header mejorado */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#30cfcf] via-[#28b5b5] to-[#bfa2ff] p-6">
            {/* Animated background elements */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-3xl"></div>
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12 blur-2xl"></div>
            
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <MapPinIcon className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white drop-shadow-lg">Búsqueda por mapa</h2>
                  <p className="text-white/90 text-sm font-medium">
                    Arrastra para seleccionar un área y filtrar actividades
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={selectionMode ? "default" : "secondary"}
                  onClick={() => setSelectionMode(!selectionMode)}
                  className={`gap-2 ${selectionMode 
                    ? 'bg-green-500 hover:bg-green-600 text-white' 
                    : 'bg-white/90 hover:bg-white text-gray-900'}`}
                >
                  <Maximize2 className="h-4 w-4" />
                  {selectionMode ? 'Modo Selección: ON' : 'Seleccionar Área'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={getUserLocation}
                  className="gap-2 bg-white/90 hover:bg-white text-gray-900"
                >
                  <Navigation className="h-4 w-4" />
                  Mi ubicación
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onClose}
                  className="gap-2 bg-white/90 hover:bg-white text-gray-900"
                >
                  <X className="h-4 w-4" />
                  Cerrar
                </Button>
              </div>
            </div>
          </div>

          {/* Instrucciones mejoradas */}
          <div className={`relative overflow-hidden ${
            selectionMode 
              ? 'bg-gradient-to-r from-green-50 via-emerald-50 to-teal-50 dark:from-green-950/20 dark:via-emerald-950/20 dark:to-teal-950/20 border-green-200 dark:border-green-800' 
              : 'bg-gradient-to-r from-blue-50 via-cyan-50 to-sky-50 dark:from-blue-950/20 dark:via-cyan-950/20 dark:to-sky-950/20 border-blue-200 dark:border-blue-800'
          } p-4 border-b`}>
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                selectionMode 
                  ? 'bg-green-500/20 backdrop-blur-sm' 
                  : 'bg-blue-500/20 backdrop-blur-sm'
              }`}>
                {selectionMode ? (
                  <Maximize2 className="w-5 h-5 text-green-700 dark:text-green-300" />
                ) : (
                  <MapPinIcon className="w-5 h-5 text-blue-700 dark:text-blue-300" />
                )}
              </div>
              
              <div className="flex-1">
                <p className={`text-sm font-semibold mb-1 ${
                  selectionMode 
                    ? 'text-green-900 dark:text-green-200' 
                    : 'text-blue-900 dark:text-blue-200'
                }`}>
                  {selectionMode ? '✅ Modo Selección Activo' : '💡 Cómo usar el mapa'}
                </p>
                <p className={`text-xs ${
                  selectionMode 
                    ? 'text-green-800 dark:text-green-300' 
                    : 'text-blue-800 dark:text-blue-300'
                }`}>
                  {selectionMode ? (
                    'Arrastra con el mouse para dibujar un rectángulo y filtrar actividades. Puedes desactivar este modo para navegar libremente.'
                  ) : (
                    'Haz clic en "Seleccionar Área" para activar el modo de selección. En este modo podrás dibujar un rectángulo sobre el mapa.'
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Mapa */}
          <div className="flex-1 relative">
            <MapContainer
              center={defaultCenter}
              zoom={12}
              style={{ height: '100%', width: '100%', cursor: selectionMode ? 'crosshair' : 'grab' }}
              zoomControl={true}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              
              <FitBounds establishments={establishments} />
              <SelectionTool 
                onBoundsChange={onBoundsChange || (() => {})} 
                selectionMode={selectionMode}
                setSelectionMode={setSelectionMode}
              />

              {/* Usuario */}
              {userLocation && (
                <Marker position={userLocation}>
                  <Popup>
                    <div className="text-center">
                      <p className="font-semibold">Tu ubicación</p>
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Establecimientos */}
              {establishments.map((establishment) => {
                // Filtrar establecimientos sin coordenadas válidas
                if (!establishment.latitude || !establishment.longitude) {
                  console.log('❌ Establecimiento sin coordenadas:', establishment.name);
                  return null;
                }
                
                const lat = establishment.latitude;
                const lng = establishment.longitude;
                
                if (lat === 0 || lng === 0) {
                  console.log('❌ Establecimiento con coordenadas inválidas:', establishment.name, lat, lng);
                  return null;
                }
                
                console.log('✅ Renderizando marcador para:', establishment.name, lat, lng);
                
                // Determinar el tipo de establecimiento
                const estType = getEstablishmentType(establishment);
                const customIcon = createEstablishmentIcon(estType);
                
                return (
                  <Marker
                    key={`establishment-${establishment.id}`}
                    position={[lat, lng]}
                    icon={customIcon}
                  >
                    <Popup className="custom-popup">
                      <div className="p-2 min-w-[220px]">
                        <div className="mb-3">
                          <Badge className={`${estType === 'restaurant' 
                            ? 'bg-gradient-to-r from-orange-500 to-red-500' 
                            : 'bg-gradient-to-r from-green-400 to-emerald-400'} text-white border-0`}>
                            {estType === 'restaurant' ? (
                              <>
                                <UtensilsCrossed className="w-3 h-3 mr-1" />
                                Restaurante
                              </>
                            ) : (
                              <>
                                <Compass className="w-3 h-3 mr-1" />
                                Tour
                              </>
                            )}
                          </Badge>
                        </div>
                        
                        <h3 className="font-bold text-base mb-2 text-gray-900">
                          {(establishment as any).title || (establishment as any).name || 'Sin nombre'}
                        </h3>
                        
                        {((establishment as any).description) && (
                          <p className="text-xs text-gray-600 mb-3 line-clamp-2">
                            {(establishment as any).description}
                          </p>
                        )}
                        
                        <div className="space-y-2 mb-3">
                          {establishment.locality && (
                            <div className="flex items-center gap-2 text-xs text-gray-600">
                              <MapPinIcon className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{establishment.locality || establishment.formatted_address}</span>
                            </div>
                          )}
                          
                          {(establishment as any).review_score && (
                            <div className="flex items-center gap-1 text-xs">
                              <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                              <span className="font-semibold">{(establishment as any).review_score.toFixed(1)}</span>
                            </div>
                          )}
                        </div>
                        
                        <Button
                          size="sm"
                          onClick={() => handleEstablishmentClick(establishment, estType)}
                          className={`w-full text-xs font-semibold ${
                            estType === 'restaurant'
                              ? 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600'
                              : 'bg-gradient-to-r from-green-400 to-emerald-400 hover:from-green-500 hover:to-emerald-500'
                          } text-white`}
                        >
                          <ExternalLink className="w-3 h-3 mr-1" />
                          Ver detalles
                        </Button>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
