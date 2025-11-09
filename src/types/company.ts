// Types for Company Profile Feature

export type EstablishmentType = 'tour_agency' | 'restaurant';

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
