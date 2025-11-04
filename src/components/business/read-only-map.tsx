"use client";
import dynamic from "next/dynamic";

interface ReadOnlyMapProps {
  coordinates: { lat: number; lng: number };
  address?: string;
}

const LeafletReadOnlyMap = dynamic<ReadOnlyMapProps>(
  () => import("./location-map/LeafletReadOnlyMap"),
  { ssr: false }
);

export default function ReadOnlyMap(props: ReadOnlyMapProps) {
  return <LeafletReadOnlyMap {...props} />;
}
