"use client";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import React, { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Maximize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Don't use default Leaflet marker - we'll create custom ones
declare let window: any;

interface ReadOnlyMapProps {
  coordinates: { lat: number; lng: number };
  address?: string;
  neighbourhood?: string;
  country?: string;
  establishmentType?: 'restaurant' | 'tours-agency' | null;
}

// Helper para formatear la dirección mostrando: calle altura, ciudad/provincia/localidad, país
const formatDisplayAddress = (
  fullAddress?: string,
  neighbourhood?: string,
  country?: string
): string => {
  const parts: string[] = [];
  
  // 1. Extraer calle + altura de la dirección completa
  if (fullAddress) {
    // Dividir por comas y limpiar espacios
    const addressParts = fullAddress.split(',').map(p => p.trim());
    
    if (addressParts.length >= 2) {
      const firstPart = addressParts[0];
      const secondPart = addressParts[1];
      
      // Detectar si el primer elemento es solo un número (formato: "2383, Avenida Santa Fe, ...")
      // Usar regex más estricto que solo detecte números puros
      const isNumberFirst = /^\d+$/.test(firstPart);
      
      if (isNumberFirst && secondPart) {
        // Formato Nominatim: "número, calle, ..."
        // Convertir a: "calle número"
        parts.push(`${secondPart} ${firstPart}`);
      } else {
        // Formato estándar: "Avenida Corrientes 1234, ..." o sin número
        // También maneja casos donde la calle ya tiene el número incluido
        parts.push(firstPart);
      }
    } else if (addressParts.length === 1) {
      // Solo hay una parte, usarla tal cual
      parts.push(addressParts[0]);
    }
  }
  
  // 2. Agregar ciudad/provincia/localidad (neighbourhood puede contener cualquiera de estos)
  if (neighbourhood && neighbourhood.trim()) {
    parts.push(neighbourhood);
  }
  
  // 3. Agregar país
  if (country && country.trim()) {
    parts.push(country);
  }
  
  return parts.length > 0 ? parts.join(', ') : 'Ubicación no especificada';
};

export default function LeafletReadOnlyMap({ 
  coordinates, 
  address, 
  neighbourhood, 
  country,
  establishmentType 
}: ReadOnlyMapProps) {
  const [modalOpen, setModalOpen] = useState(false);
  
  // Coordenada por defecto: Obelisco de Buenos Aires
  const OBELISCO = { lat: -34.6037389, lng: -58.3815704 };

  // Si las coordenadas son (0,0), usar Obelisco
  const getMapCoords = (coords: { lat: number; lng: number }) =>
    coords.lat === 0 && coords.lng === 0 ? OBELISCO : coords;

  const mapCoords = getMapCoords(coordinates);
  
  // Formatear dirección para mostrar solo calle + altura, barrio y país
  const displayAddress = formatDisplayAddress(address, neighbourhood, country);

  // Create custom marker - EXACT COPY from CompanyMapView
  const customIcon = useMemo(() => {
    // Determine color based on establishment type - SAME AS CompanyMapView line 145-147
    const markerColor = establishmentType === 'restaurant' 
      ? '#f97316' // orange-500
      : establishmentType === 'tours-agency'
      ? '#10b981' // green-500
      : '#30cfcf'; // turquoise default
    
    // EXACT SAME SVG paths as CompanyMapView lines 159-162
    const svgPath = establishmentType === 'restaurant'
      ? '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>'
      : establishmentType === 'tours-agency'
      ? '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'
      : '<circle cx="12" cy="12" r="4"/>';
    
    // EXACT SAME HTML as CompanyMapView line 158
    return L.divIcon({
      className: 'custom-div-icon',
      html: `<div style="background-color: ${markerColor}; width: 28px; height: 28px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; cursor: pointer;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      ${svgPath}
                    </svg>
                  </div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
  }, [establishmentType]);

  // Componente de mapa reutilizable
  const MapView = React.useMemo(() => {
    return function MapViewImpl(props: { 
      coords: { lat: number; lng: number }, 
      height?: string,
      zoom?: number 
    }) {
      return (
        <MapContainer
          center={[props.coords.lat, props.coords.lng]}
          zoom={props.zoom || 15}
          style={{ height: props.height || "100%", width: "100%" }}
          className="z-0"
          scrollWheelZoom={true}
          dragging={true}
          zoomControl={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker 
            position={[props.coords.lat, props.coords.lng]} 
            icon={customIcon}
          />
        </MapContainer>
      );
    }
  }, [customIcon]);

  return (
    <>
      <div className="relative h-48 md:h-64 lg:h-80 w-full rounded-xl overflow-hidden border-2 border-[#30cfcf]/20 shadow-lg">
        {/* Botón de expandir con gradient */}
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogTrigger asChild>
            <button
              type="button"
              className="absolute top-3 right-3 z-30 flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#30cfcf] to-[#28b5b5] hover:from-[#28b5b5] hover:to-[#30cfcf] px-3 py-2 text-xs font-bold shadow-lg hover:shadow-xl border border-white/20 transition-all duration-200 text-white backdrop-blur-sm hover:scale-105"
              title="Ampliar mapa"
            >
              <Maximize2 className="h-4 w-4" /> 
              <span className="hidden sm:inline">Ampliar mapa</span>
            </button>
          </DialogTrigger>
          
          {/* Modal con mapa expandido */}
          <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] flex flex-col p-0 bg-transparent border-none shadow-none gap-0">
            <div className="flex-1 min-h-[600px] relative rounded-lg overflow-hidden bg-background border border-border shadow-2xl">
              <MapView coords={mapCoords} height="100%" zoom={15} />
              
              {/* Info overlay en modal with gradient */}
              <div className="absolute bottom-6 left-6 right-6 rounded-xl bg-gradient-to-br from-white/95 via-white/90 to-[#30cfcf]/10 dark:from-gray-900/95 dark:via-gray-800/90 dark:to-[#30cfcf]/10 px-5 py-4 backdrop-blur-md z-10 shadow-2xl border-2 border-[#30cfcf]/30">
                <div className="font-bold text-foreground mb-2 text-lg flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-gradient-to-r from-[#30cfcf] to-[#28b5b5] animate-pulse"></div>
                  {displayAddress}
                </div>
                <div className="text-sm text-muted-foreground font-mono">
                  📍 {mapCoords.lat.toFixed(6)}, {mapCoords.lng.toFixed(6)}
                </div>
              </div>

              {/* Botón cerrar en modal con gradient */}
              <button
                onClick={() => setModalOpen(false)}
                className="absolute top-4 right-4 z-20 flex items-center gap-2 rounded-lg bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 px-4 py-2 text-sm font-bold shadow-xl hover:shadow-2xl border border-white/20 transition-all duration-200 text-white backdrop-blur-sm hover:scale-105"
              >
                <X className="h-4 w-4" />
                Cerrar
              </button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Mapa principal (vista previa) */}
        <MapView coords={mapCoords} />
        
        {/* Info overlay with gradient */}
        <div className="absolute bottom-4 left-4 right-4 rounded-xl bg-gradient-to-br from-white/95 via-white/90 to-[#30cfcf]/10 dark:from-gray-900/95 dark:via-gray-800/90 dark:to-[#30cfcf]/10 px-4 py-3 text-sm backdrop-blur-md z-10 shadow-xl border-2 border-[#30cfcf]/30">
          <div className="font-bold text-foreground mb-1 flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-gradient-to-r from-[#30cfcf] to-[#28b5b5] animate-pulse"></div>
            {displayAddress}
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            📍 {mapCoords.lat.toFixed(6)}, {mapCoords.lng.toFixed(6)}
          </div>
        </div>
      </div>
    </>
  );
}
