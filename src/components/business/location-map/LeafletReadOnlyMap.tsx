"use client";
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import React, { useState } from "react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Maximize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Corrige el icono por defecto de Leaflet para que se vea bien
declare let window: any;
if (typeof window !== "undefined" && L.Icon.Default) {
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.3/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.3/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.3/dist/images/marker-shadow.png",
  });
}

interface ReadOnlyMapProps {
  coordinates: { lat: number; lng: number };
  address?: string;
}

export default function LeafletReadOnlyMap({ coordinates, address }: ReadOnlyMapProps) {
  const [modalOpen, setModalOpen] = useState(false);
  
  // Coordenada por defecto: Obelisco de Buenos Aires
  const OBELISCO = { lat: -34.6037389, lng: -58.3815704 };

  // Si las coordenadas son (0,0), usar Obelisco
  const getMapCoords = (coords: { lat: number; lng: number }) =>
    coords.lat === 0 && coords.lng === 0 ? OBELISCO : coords;

  const mapCoords = getMapCoords(coordinates);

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
          <Marker position={[props.coords.lat, props.coords.lng]} />
        </MapContainer>
      );
    }
  }, []);

  return (
    <>
      <div className="relative h-96 w-full rounded-lg overflow-hidden border border-border">
        {/* Botón de expandir */}
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogTrigger asChild>
            <button
              type="button"
              className="absolute top-3 right-3 z-[1100] flex items-center gap-1.5 rounded-lg bg-background/90 px-3 py-2 text-xs font-medium shadow-md hover:bg-background border border-border transition-colors backdrop-blur-sm"
              title="Ampliar mapa"
            >
              <Maximize2 className="h-4 w-4" /> 
              <span>Ampliar mapa</span>
            </button>
          </DialogTrigger>
          
          {/* Modal con mapa expandido */}
          <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] flex flex-col p-0 bg-transparent border-none shadow-none gap-0">
            <div className="flex-1 min-h-[600px] relative rounded-lg overflow-hidden bg-background border border-border shadow-2xl">
              <MapView coords={mapCoords} height="100%" zoom={15} />
              
              {/* Info overlay en modal */}
              <div className="absolute bottom-6 left-6 right-6 rounded-lg bg-background/95 px-4 py-3 backdrop-blur-sm z-[1000] shadow-xl border border-border">
                {address && (
                  <div className="font-semibold text-foreground mb-1.5 text-base">
                    {address}
                  </div>
                )}
                <div className="text-sm text-muted-foreground font-mono">
                  Coordenadas: {mapCoords.lat.toFixed(6)}, {mapCoords.lng.toFixed(6)}
                </div>
              </div>

              {/* Botón cerrar en modal */}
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

        {/* Mapa principal (vista previa) */}
        <MapView coords={mapCoords} />
        
        {/* Info overlay */}
        <div className="absolute bottom-4 left-4 right-4 rounded-lg bg-background/95 px-4 py-3 text-sm backdrop-blur-sm z-[1000] shadow-lg border border-border">
          {address && (
            <div className="font-medium text-foreground mb-1">
              {address}
            </div>
          )}
          <div className="text-xs text-muted-foreground font-mono">
            Coordenadas: {mapCoords.lat.toFixed(6)}, {mapCoords.lng.toFixed(6)}
          </div>
        </div>
      </div>
    </>
  );
}
