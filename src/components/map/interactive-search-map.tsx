'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { MapContainer, TileLayer, Marker, Popup, Rectangle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/components/ui/button';
import { X, Maximize2, Navigation, Trash2 } from 'lucide-react';
import type { AppActivity } from '@/services/activityService';
import type { EstablishmentOut } from '@/services/establishmentService';

// Iconos personalizados para actividades y establecimientos
const activityIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="14" fill="#3B82F6" stroke="white" stroke-width="2"/>
      <path d="M16 8 L20 14 L16 12 L12 14 Z" fill="white"/>
      <circle cx="16" cy="18" r="3" fill="white"/>
    </svg>
  `),
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

const establishmentIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="14" fill="#10B981" stroke="white" stroke-width="2"/>
      <rect x="10" y="10" width="12" height="10" fill="white" rx="1"/>
      <rect x="13" y="14" width="2" height="3" fill="#10B981"/>
      <rect x="17" y="14" width="2" height="3" fill="#10B981"/>
      <rect x="13" y="20" width="6" height="3" fill="white"/>
    </svg>
  `),
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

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
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);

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
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Búsqueda por mapa</h2>
              <p className="text-blue-100 text-sm">
                Arrastra para seleccionar un área y filtrar actividades
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={selectionMode ? "default" : "secondary"}
                onClick={() => setSelectionMode(!selectionMode)}
                className="gap-2"
              >
                <Maximize2 className="h-4 w-4" />
                {selectionMode ? 'Modo Selección: ON' : 'Seleccionar Área'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={getUserLocation}
                className="gap-2"
              >
                <Navigation className="h-4 w-4" />
                Mi ubicación
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={onClose}
                className="gap-2"
              >
                <X className="h-4 w-4" />
                Cerrar
              </Button>
            </div>
          </div>

          {/* Instrucciones */}
          <div className={`${selectionMode ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800' : 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800'} p-3 border-b`}>
            <p className={`text-sm ${selectionMode ? 'text-green-900 dark:text-green-200' : 'text-blue-900 dark:text-blue-200'} text-center`}>
              {selectionMode ? (
                <>
                  ✅ <strong>Modo Selección Activo:</strong> Arrastra con el mouse para dibujar un rectángulo y filtrar actividades. Puedes desactivar este modo para navegar libremente.
                </>
              ) : (
                <>
                  💡 <strong>Cómo usar:</strong> Haz clic en &quot;Seleccionar Área&quot; para activar el modo de selección. En este modo podrás dibujar un rectángulo sobre el mapa.
                </>
              )}
            </p>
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
                
                return (
                  <Marker
                    key={`establishment-${establishment.id}`}
                    position={[lat, lng]}
                    icon={establishmentIcon}
                  >
                    <Popup>
                      <div className="min-w-[200px]">
                        <h3 className="font-bold text-lg mb-1">{establishment.name || 'Sin nombre'}</h3>
                        <p className="text-sm text-gray-600 mb-2">{establishment.type || 'Establecimiento'}</p>
                        {establishment.description && (
                          <p className="text-xs text-gray-500 mb-2 line-clamp-2">
                            {establishment.description}
                          </p>
                        )}
                        {establishment.contact_phone && (
                          <p className="text-xs text-gray-600">
                            📞 {establishment.contact_phone}
                          </p>
                        )}
                        <p className="text-xs text-gray-500 mt-2">
                          📍 {establishment.locality || establishment.formatted_address || 'Sin dirección'}
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>

            {/* Leyenda */}
            <div className="absolute bottom-4 left-4 bg-white dark:bg-gray-800 p-3 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-[1000]">
              <h4 className="font-semibold text-sm mb-2">Leyenda</h4>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  <div className="w-6 h-6 rounded-full bg-green-500 border-2 border-white" />
                  <span>Establecimientos ({establishments.length})</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
