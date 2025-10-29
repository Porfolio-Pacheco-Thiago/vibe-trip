"use client";
import dynamic from "next/dynamic";

interface LocationMapProps {
  coordinates: { lat: number; lng: number };
  onCoordinatesChange: (coords: { lat: number; lng: number }) => void;
  onAddressChange?: (address: string) => void;
  addressInput?: string;
  addressInputActive?: boolean;
  onAddressInputActiveChange?: (active: boolean) => void;
}

const LeafletMap = dynamic<LocationMapProps>(
  () => import("./location-map/LeafletMap"),
  { ssr: false }
);

export default function LocationMap(props: LocationMapProps) {
  return <LeafletMap {...props} />;
}
