"use client";
import dynamic from "next/dynamic";

// Datos completos de geolocalización obtenidos de Nominatim
export interface LocationData {
  place_id?: string;           // ID único del lugar en Nominatim
  formatted_address: string;   // Dirección formateada completa
  latitude: number;            // Latitud
  longitude: number;           // Longitud
  country?: string;            // País (ej: "Argentina")
  locality?: string;           // Localidad/Ciudad (ej: "Buenos Aires")
  postal_code?: string;        // Código postal
  additional_info?: string;    // Información adicional (ej: barrio, provincia)
}

interface LocationMapProps {
  coordinates: { lat: number; lng: number };
  onCoordinatesChange: (coords: { lat: number; lng: number }) => void;
  onAddressChange?: (address: string) => void;
  onLocationDataChange?: (data: LocationData) => void;  // Nuevo callback con todos los datos
  addressInput?: string;
  addressInputActive?: boolean;
  onAddressInputActiveChange?: (active: boolean) => void;
}

const LeafletMap = dynamic<LocationMapProps>(
  () => import("./location-map/leaflet-map"),
  { ssr: false }
);

export default function LocationMap(props: LocationMapProps) {
  return <LeafletMap {...props} />;
}
