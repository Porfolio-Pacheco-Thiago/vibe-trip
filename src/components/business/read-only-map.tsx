"use client";
import dynamic from "next/dynamic";

interface ReadOnlyMapProps {
  coordinates: { lat: number; lng: number };
  address?: string;
  neighbourhood?: string;
  country?: string;
  establishmentType?: 'restaurant' | 'tours-agency' | null;
}

const LeafletReadOnlyMap = dynamic<ReadOnlyMapProps>(
  () => import("./location-map/leaflet-read-only-map"),
  { ssr: false }
);

export default function ReadOnlyMap(props: ReadOnlyMapProps) {
  return <LeafletReadOnlyMap {...props} />;
}
