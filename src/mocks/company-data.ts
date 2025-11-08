// Mock data for Company Profile feature
import type { CompanyProfile, CompanyEstablishment } from '@/types/company';

export const mockCompanies: CompanyProfile[] = [
  {
    id: 1,
    name: 'Aventura Total S.A.',
    logo: 'https://via.placeholder.com/160x160/30CFCF/FFFFFF?text=Aventura+Total',
    contact: {
      email: 'info@aventuratotal.com',
      phone: '+54 11 4567-8900',
      address: 'Av. Corrientes 1234, CABA, Buenos Aires',
      website: 'https://aventuratotal.com',
    },
    metrics: {
      totalRevenue: 2450000,
      totalBookings: 1247,
      averageRating: 4.7,
    },
    establishmentIds: [1, 2, 3],
  },
  {
    id: 2,
    name: 'Sabores del Sur',
    logo: 'https://via.placeholder.com/160x160/30CFCF/FFFFFF?text=Sabores+del+Sur',
    contact: {
      email: 'contacto@saboresdelsur.com',
      phone: '+54 11 5678-9012',
      address: 'Calle Florida 456, CABA, Buenos Aires',
      website: 'https://saboresdelsur.com',
    },
    metrics: {
      totalRevenue: 1850000,
      totalBookings: 892,
      averageRating: 4.5,
    },
    establishmentIds: [4, 5],
  },
  {
    id: 3,
    name: 'Experiencias Patagónicas',
    logo: 'https://via.placeholder.com/160x160/30CFCF/FFFFFF?text=Experiencias+Patagonicas',
    contact: {
      email: 'info@experienciaspatagonicas.com',
      phone: '+54 294 443-2100',
      address: 'San Martín 789, Bariloche, Río Negro',
      website: 'https://experienciaspatagonicas.com',
    },
    metrics: {
      totalRevenue: 3200000,
      totalBookings: 1583,
      averageRating: 4.8,
    },
    establishmentIds: [6, 7, 8, 9],
  },
];

export const mockEstablishments: CompanyEstablishment[] = [
  // Aventura Total S.A. establishments
  {
    id: 1,
    name: 'Aventura Total - Palermo',
    type: 'tour_agency',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Aventura+Palermo',
    description: 'Agencia de turismo especializada en experiencias urbanas y culturales en Buenos Aires.',
    address: 'Av. Santa Fe 3456, Palermo',
    city: 'Buenos Aires',
    country: 'Argentina',
    rating: 4.7,
    reviews: 234,
    coordinates: { lat: -34.5882, lng: -58.4205 },
    companyId: 1,
  },
  {
    id: 2,
    name: 'Aventura Total - Tigre',
    type: 'tour_agency',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Aventura+Tigre',
    description: 'Excursiones al delta del Paraná, paseos en lancha y actividades náuticas.',
    address: 'Av. Liniers 234, Tigre Centro',
    city: 'Tigre',
    country: 'Argentina',
    rating: 4.8,
    reviews: 189,
    coordinates: { lat: -34.4264, lng: -58.5795 },
    companyId: 1,
  },
  {
    id: 3,
    name: 'Café Aventura',
    type: 'restaurant',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Cafe+Aventura',
    description: 'Cafetería temática con comida regional argentina y vistas panorámicas.',
    address: 'Av. del Libertador 5678, Belgrano',
    city: 'Buenos Aires',
    country: 'Argentina',
    rating: 4.5,
    reviews: 412,
    coordinates: { lat: -34.5592, lng: -58.4542 },
    companyId: 1,
  },

  // Sabores del Sur establishments
  {
    id: 4,
    name: 'Parrilla del Sur',
    type: 'restaurant',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Parrilla+del+Sur',
    description: 'Parrilla tradicional argentina con carnes premium y maridaje de vinos.',
    address: 'Av. Callao 890, Recoleta',
    city: 'Buenos Aires',
    country: 'Argentina',
    rating: 4.9,
    reviews: 876,
    coordinates: { lat: -34.5937, lng: -58.3927 },
    companyId: 2,
  },
  {
    id: 5,
    name: 'Sabores Criollos',
    type: 'restaurant',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Sabores+Criollos',
    description: 'Cocina criolla y platos típicos de la región pampeana.',
    address: 'Defensa 1234, San Telmo',
    city: 'Buenos Aires',
    country: 'Argentina',
    rating: 4.6,
    reviews: 534,
    coordinates: { lat: -34.6217, lng: -58.3729 },
    companyId: 2,
  },

  // Experiencias Patagónicas establishments
  {
    id: 6,
    name: 'Patagonia Adventures - Bariloche',
    type: 'tour_agency',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Patagonia+Bariloche',
    description: 'Tours de montaña, trekking y experiencias de aventura en los Andes patagónicos.',
    address: 'Mitre 456, Centro',
    city: 'Bariloche',
    country: 'Argentina',
    rating: 4.9,
    reviews: 654,
    coordinates: { lat: -41.1335, lng: -71.3103 },
    companyId: 3,
  },
  {
    id: 7,
    name: 'Refugio de Montaña',
    type: 'restaurant',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Refugio+de+Montana',
    description: 'Restaurante de montaña con especialidades patagónicas y vista al lago.',
    address: 'Av. Bustillo Km 8',
    city: 'Bariloche',
    country: 'Argentina',
    rating: 4.8,
    reviews: 423,
    coordinates: { lat: -41.0975, lng: -71.4436 },
    companyId: 3,
  },
  {
    id: 8,
    name: 'Patagonia Adventures - El Calafate',
    type: 'tour_agency',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Patagonia+Calafate',
    description: 'Excursiones al Glaciar Perito Moreno y Parque Nacional Los Glaciares.',
    address: 'Av. del Libertador 1234',
    city: 'El Calafate',
    country: 'Argentina',
    rating: 5.0,
    reviews: 789,
    coordinates: { lat: -50.3378, lng: -72.2647 },
    companyId: 3,
  },
  {
    id: 9,
    name: 'Cervecería Patagónica',
    type: 'restaurant',
    image: 'https://via.placeholder.com/400x300/30CFCF/FFFFFF?text=Cerveceria+Patagonica',
    description: 'Cervecería artesanal con comida regional y música en vivo.',
    address: 'Av. San Martín 789',
    city: 'Bariloche',
    country: 'Argentina',
    rating: 4.7,
    reviews: 512,
    coordinates: { lat: -41.1344, lng: -71.3020 },
    companyId: 3,
  },
];

// Helper functions for data access
export const getCompanyById = (id: number): CompanyProfile | undefined => {
  return mockCompanies.find(company => company.id === id);
};

export const getEstablishmentsByCompanyId = (companyId: number): CompanyEstablishment[] => {
  return mockEstablishments.filter(est => est.companyId === companyId);
};

export const getEstablishmentById = (id: number): CompanyEstablishment | undefined => {
  return mockEstablishments.find(est => est.id === id);
};

export const getCompanyIdByEstablishmentId = (establishmentId: number): number | undefined => {
  const establishment = mockEstablishments.find(est => est.id === establishmentId);
  return establishment?.companyId;
};

// Simulate async API calls
export const fetchCompanyById = async (id: number): Promise<CompanyProfile> => {
  await new Promise(resolve => setTimeout(resolve, 800)); // Simulate network delay
  const company = getCompanyById(id);
  if (!company) {
    throw new Error('Company not found');
  }
  return company;
};

export const fetchEstablishmentsByCompanyId = async (companyId: number): Promise<CompanyEstablishment[]> => {
  await new Promise(resolve => setTimeout(resolve, 600)); // Simulate network delay
  return getEstablishmentsByCompanyId(companyId);
};

export const fetchCompanyIdByEstablishmentId = async (establishmentId: number): Promise<number | undefined> => {
  await new Promise(resolve => setTimeout(resolve, 300)); // Simulate network delay
  return getCompanyIdByEstablishmentId(establishmentId);
};
