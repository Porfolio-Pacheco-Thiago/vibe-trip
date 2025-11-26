// Servicio para calcular trending/populares según US-08
import { establishmentService, type RestaurantOut, type TourOut } from './establishmentService';

export interface TrendingActivity {
  id: number;
  title: string;
  description: string;
  type: 'restaurant' | 'tour';
  trendingScore: number;
  verified_average_rating: number;
  verified_reviews_count: number;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Calcula el score de trending basado en la fórmula:
 * score = verified_reviews_count * verified_average_rating
 * 
 * Requisito US-08: "Las actividades con mayor relación cantidad de votos/calificación promedio recientes 
 * deben aparecer en la parte superior"
 */
function calculateTrendingScore(verified_reviews_count: number, verified_average_rating: number | null): number {
  if (!verified_average_rating || verified_reviews_count === 0) {
    return 0;
  }
  return verified_reviews_count * verified_average_rating;
}

/**
 * Convierte un RestaurantOut a TrendingActivity
 */
function restaurantToTrending(restaurant: RestaurantOut): TrendingActivity {
  return {
    id: restaurant.id,
    title: restaurant.title,
    description: restaurant.description || '',
    type: 'restaurant',
    trendingScore: calculateTrendingScore(restaurant.verified_reviews_count, restaurant.verified_score ?? null),
    verified_average_rating: restaurant.verified_score ?? 0,
    verified_reviews_count: restaurant.verified_reviews_count,
    formatted_address: restaurant.formatted_address,
    latitude: restaurant.latitude,
    longitude: restaurant.longitude,
  };
}

/**
 * Convierte un TourOut a TrendingActivity
 */
function tourToTrending(tour: TourOut): TrendingActivity {
  return {
    id: tour.id,
    title: tour.title,
    description: tour.description,
    type: 'tour',
    trendingScore: calculateTrendingScore(tour.verified_reviews_count, tour.verified_score ?? null),
    verified_average_rating: tour.verified_score ?? 0,
    verified_reviews_count: tour.verified_reviews_count,
    formatted_address: tour.formatted_address,
    latitude: tour.latitude,
    longitude: tour.longitude,
  };
}

/**
 * Obtiene el Top 3 de restaurantes trending
 * Requisito US-08: "Top 3 unicamente"
 */
export async function getTrendingRestaurants(token?: string): Promise<TrendingActivity[]> {
  try {
    const restaurants = await establishmentService.listRestaurants(token || '');
    
    // Convertir a TrendingActivity y ordenar por score descendente
    const trendingRestaurants = restaurants
      .map(restaurantToTrending)
      .filter(r => r.trendingScore > 0) // Solo con reviews verificadas
      .sort((a, b) => b.trendingScore - a.trendingScore)
      .slice(0, 3); // Top 3
    
    return trendingRestaurants;
  } catch (error) {
    console.error('Error obteniendo trending restaurants:', error);
    return [];
  }
}

/**
 * Obtiene el Top 3 de tours trending
 * Requisito US-08: "Top 3 unicamente"
 */
export async function getTrendingTours(token?: string): Promise<TrendingActivity[]> {
  try {
    const tours = await establishmentService.listTours(token);
    
    // Convertir a TrendingActivity y ordenar por score descendente
    const trendingTours = tours
      .map(tourToTrending)
      .filter(t => t.trendingScore > 0) // Solo con reviews verificadas
      .sort((a, b) => b.trendingScore - a.trendingScore)
      .slice(0, 3); // Top 3
    
    return trendingTours;
  } catch (error) {
    console.error('Error obteniendo trending tours:', error);
    return [];
  }
}

/**
 * Obtiene el Top 3 global (mezclando restaurants y tours)
 * Requisito US-08: "Top 3 global"
 */
export async function getTrendingGlobal(token?: string): Promise<TrendingActivity[]> {
  try {
    const [restaurants, tours] = await Promise.all([
      establishmentService.listRestaurants(token || ''),
      establishmentService.listTours(token),
    ]);
    
    // Combinar todos
    const allActivities = [
      ...restaurants.map(restaurantToTrending),
      ...tours.map(tourToTrending),
    ];
    
    // Ordenar por score y tomar Top 3
    const trendingGlobal = allActivities
      .filter(a => a.trendingScore > 0)
      .sort((a, b) => b.trendingScore - a.trendingScore)
      .slice(0, 3);
    
    return trendingGlobal;
  } catch (error) {
    console.error('Error obteniendo trending global:', error);
    return [];
  }
}

export const trendingService = {
  getTrendingRestaurants,
  getTrendingTours,
  getTrendingGlobal,
};
