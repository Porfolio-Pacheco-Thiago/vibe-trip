// Types for Company Profile Feature

// Tipo de establecimiento normalizado en el frontend
// IMPORTANT: Solo usar 'restaurant', 'tours_agency' o 'tour' en todo el código
export type EstablishmentType = 'tours_agency' | 'restaurant' | 'tour';

export interface CompanyContact {
  email: string;
  phone: string;
  address: string;
  website?: string;
}

export interface CompanyMetrics {
  totalRevenue: number;
  totalBookings: number;
  averageRating: number;
}

export interface CompanyProfile {
  id: number;
  name: string;
  logo: string;
  description?: string;
  contact: CompanyContact;
  metrics: CompanyMetrics;
  establishmentIds: number[];
}

export interface CompanyEstablishment {
  id: number;
  uniqueKey?: string; // Unique identifier combining type and id to prevent duplicates
  name: string;
  type: EstablishmentType;
  image: string;
  description: string;
  address: string;
  city: string;
  country: string;
  rating: number;
  reviews: number;
  coordinates: {
    lat: number;
    lng: number;
  };
  companyId: number;
}
