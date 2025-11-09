"use client";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Maximize2 } from "lucide-react";

// Corrige el icono por defecto de Leaflet para que se vea bien
declare let window: any;
if (typeof window !== "undefined" && L.Icon.Default) {
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.3/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.3/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.3/dist/images/marker-shadow.png",
  });
}

// Importar el tipo desde el archivo padre
import type { LocationData } from '../location-map';

interface LocationMapProps {
  coordinates: { lat: number; lng: number };
  onCoordinatesChange: (coords: { lat: number; lng: number }) => void;
  onAddressChange?: (address: string) => void;
  onLocationDataChange?: (data: LocationData) => void;
  addressInput?: string;
  addressInputActive?: boolean;
  onAddressInputActiveChange?: (active: boolean) => void;
}

function LocationMarker({ coordinates, onCoordinatesChange }: LocationMapProps) {
  useMapEvents({
    click(e) {
      onCoordinatesChange({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  // No mostrar marcador si las coordenadas son (0,0)
  if (coordinates.lat === 0 && coordinates.lng === 0) {
    return null;
  }
  return <Marker position={[coordinates.lat, coordinates.lng]} />;
}

export default function LeafletMap({ coordinates, onCoordinatesChange, onAddressChange, onLocationDataChange, addressInput, addressInputActive, onAddressInputActiveChange }: LocationMapProps) {
  // Coordenada por defecto: Obelisco de Buenos Aires
  const OBELISCO = { lat: -34.6037389, lng: -58.3815704 }; // 🏷️ MAQUETADO (default location)

  // Si las coordenadas son (0,0), usar Obelisco SOLO para el mapa, pero mantener el valor original en el estado
  const getMapCoords = (coords: { lat: number; lng: number }) =>
    coords.lat === 0 && coords.lng === 0 ? OBELISCO : coords;

  const [address, setAddress] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalCoords, setModalCoords] = useState(coordinates.lat === 0 && coordinates.lng === 0 ? OBELISCO : coordinates);

  // Solo actualiza modalCoords cuando se abre el modal
  useEffect(() => {
    if (modalOpen) setModalCoords(getMapCoords(coordinates));
  }, [modalOpen, coordinates]);

  // Geocodificación directa: buscar dirección escrita por el usuario
  useEffect(() => {
    if (addressInputActive && addressInput && addressInput.length > 3) {
      // Buscar dirección solo si el usuario está escribiendo
      const timeoutId = setTimeout(async () => {
        try {
          const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(addressInput)}&accept-language=es&limit=1&addressdetails=1`;
          const res = await fetch(url);
          if (!res.ok) return;
          const data = await res.json();
          if (data && data.length > 0) {
            const result = data[0];
            const { lat, lon, place_id, display_name, address } = result;
            onCoordinatesChange({ lat: parseFloat(lat), lng: parseFloat(lon) });
            
            // Enviar todos los datos de ubicación si hay callback
            if (onLocationDataChange) {
              const locationData: LocationData = {
                place_id: place_id?.toString(),
                formatted_address: display_name || addressInput,
                latitude: parseFloat(lat),
                longitude: parseFloat(lon),
                country: address?.country,
                locality: address?.city || address?.town || address?.village || address?.municipality,
                postal_code: address?.postcode,
                additional_info: address?.state || address?.suburb || address?.neighbourhood || address?.county,
              };
              onLocationDataChange(locationData);
            }
          }
        } catch {}
      }, 700);
      return () => clearTimeout(timeoutId);
    }
  }, [addressInput, addressInputActive, onCoordinatesChange, onLocationDataChange]);

  // Evitar race conditions y flicker de dirección SOLO si el usuario NO está escribiendo
  useEffect(() => {
    // No hacer reverse geocoding si las coordenadas son (0,0) o si el usuario está escribiendo
    if (addressInputActive || (coordinates.lat === 0 && coordinates.lng === 0)) return;
    let cancelado = false;
    let timeoutId: NodeJS.Timeout | null = null;
    async function fetchAddress() {
      timeoutId = setTimeout(async () => {
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coordinates.lat}&lon=${coordinates.lng}&accept-language=es&addressdetails=1`;
          const res = await fetch(url, {
            headers: {
              // El header User-Agent es ignorado por los navegadores, así que lo quitamos para evitar problemas CORS
            },
          });
          if (cancelado) return;
          if (!res.ok) throw new Error('No response');
          const data = await res.json();
          let direccion = "Dirección no encontrada";
          if (data.address) {
            const { road, house_number } = data.address;
            if (road && house_number) direccion = `${road} ${house_number}`;
            else if (road) direccion = road;
            else if (data.name) direccion = data.name;
            else if (data.display_name) direccion = data.display_name;
          } else if (data.name) {
            direccion = data.name;
          } else if (data.display_name) {
            direccion = data.display_name;
          }
          setAddress(direccion);
          if (onAddressChange) onAddressChange(direccion);
          
          // Enviar TODOS los datos de ubicación capturados de Nominatim
          if (onLocationDataChange && data) {
            const locationData: LocationData = {
              place_id: data.place_id?.toString(),
              formatted_address: data.display_name || direccion,
              latitude: coordinates.lat,
              longitude: coordinates.lng,
              country: data.address?.country,
              locality: data.address?.city || data.address?.town || data.address?.village || data.address?.municipality,
              postal_code: data.address?.postcode,
              additional_info: data.address?.state || data.address?.suburb || data.address?.neighbourhood || data.address?.county,
            };
            console.log('📍 Datos completos de ubicación capturados:', locationData);
            onLocationDataChange(locationData);
          }
        } catch {
          if (!cancelado) {
            setAddress("Dirección no encontrada");
            if (onAddressChange) onAddressChange("");
          }
        }
      }, 500); // Espera 500ms antes de consultar
    }
    fetchAddress();
    return () => {
      cancelado = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [coordinates, onAddressChange, onLocationDataChange, addressInputActive]);

  // Mapa embebido
  const MapView = React.useMemo(() => {
    return function MapViewImpl(props: { coords: { lat: number; lng: number }, onCoords: (c: { lat: number; lng: number }) => void, height?: string }) {
      const mapRef = React.useRef<any>(null);
      // Efecto para centrar el mapa cuando cambian las coordenadas (por búsqueda de dirección)
      useEffect(() => {
        if (mapRef.current) {
          mapRef.current.setView([
            getMapCoords(props.coords).lat,
            getMapCoords(props.coords).lng
          ]);
        }
      }, [props.coords.lat, props.coords.lng]);
      return (
        <MapContainer
          center={[getMapCoords(props.coords).lat, getMapCoords(props.coords).lng]}
          zoom={13}
          style={{ height: props.height || "100%", width: "100%" }}
          className="z-0"
          whenReady={() => {}}
          ref={mapRef}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <LocationMarker coordinates={getMapCoords(props.coords)} onCoordinatesChange={props.onCoords} />
        </MapContainer>
      );
    }
  }, []);

  return (
    <div className="relative h-64 w-full rounded-lg overflow-hidden">
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            className="absolute top-3 right-3 z-[1100] flex items-center gap-1 rounded bg-background/80 px-2 py-1 text-xs font-medium shadow hover:bg-background"
            title="Ampliar mapa"
          >
            <Maximize2 className="h-4 w-4" /> Ampliar mapa
          </button>
        </DialogTrigger>
        <DialogContent className="max-w-[98vw] w-[98vw] h-[90vh] flex flex-col p-0 bg-transparent border-none shadow-none">
          <div className="flex-1 min-h-[600px] relative rounded-lg overflow-hidden">
            <MapView
              coords={modalCoords}
              onCoords={(c) => setModalCoords(c)}
              height="100%"
            />
            <div className="absolute bottom-4 right-4 flex flex-col gap-2 z-[1001]">
              <button
                className="px-4 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={() => {
                  onCoordinatesChange(modalCoords);
                  setModalOpen(false);
                }}
              >
                Usar esta ubicación
              </button>
              <button
                className="px-4 py-2 rounded bg-muted text-foreground hover:bg-muted/80"
                onClick={() => setModalOpen(false)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <div className="relative z-0 h-full">
        <MapView coords={getMapCoords(coordinates)} onCoords={onCoordinatesChange} />
      </div>
      <div className="absolute bottom-4 left-4 rounded-lg bg-background/90 px-3 py-2 text-xs font-mono backdrop-blur-sm z-[1000]">
        <div className="text-muted-foreground">
          Lat: {getMapCoords(coordinates).lat.toFixed(4)}, Lng: {getMapCoords(coordinates).lng.toFixed(4)}
        </div>
        <div className="text-xs mt-1 text-foreground max-w-xs truncate" title={address}>
          {address}
        </div>
      </div>
    </div>
  );
}
