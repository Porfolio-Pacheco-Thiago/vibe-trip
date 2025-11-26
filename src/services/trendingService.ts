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
 * Obtiene el Top 3 de restaurantes trending desde el backend
 * Endpoint: GET /api/v1/trending_restaurants
 * Requisito US-08: "Top 3 unicamente"
 */
export async function getTrendingRestaurants(token?: string): Promise<TrendingActivity[]> {
  try {
    const response = await fetch('https://rpletec.fun/api/v1/trending_restaurants', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    
    if (!response.ok) {
      throw new Error('Error fetching trending restaurants');
    }
    
    const trendingData = await response.json();
    
    // El backend devuelve: [{ restaurant_id, total_reviews, avg_rating, score }]
    // Necesitamos obtener los detalles completos de cada restaurante
    const restaurantIds = trendingData.map((t: any) => t.restaurant_id);
    
    if (restaurantIds.length === 0) {
      return [];
    }
    
    // Obtener todos los restaurantes para encontrar los trending
    const allRestaurants = await establishmentService.listRestaurants(token || '');
    
    // Filtrar solo los restaurantes que están en la lista de trending y mapear
    const trending = restaurantIds
      .map((id: number) => {
        const restaurant = allRestaurants.find(r => r.id === id);
        if (!restaurant) return null;
        
        const trendingInfo = trendingData.find((t: any) => t.restaurant_id === id);
        
        return {
          id: restaurant.id,
          title: restaurant.title,
          description: restaurant.description || '',
          type: 'restaurant' as const,
          trendingScore: parseFloat(trendingInfo?.score || '0'),
          verified_average_rating: parseFloat(trendingInfo?.avg_rating || '0'),
          verified_reviews_count: trendingInfo?.total_reviews || 0,
          formatted_address: restaurant.formatted_address,
          latitude: restaurant.latitude,
          longitude: restaurant.longitude,
        };
      })
      .filter((r: any) => r !== null) as TrendingActivity[];
    
    return trending;
  } catch (error) {
    console.error('Error obteniendo trending restaurants:', error);
    // Fallback a cálculo local si el endpoint falla
    try {
      const restaurants = await establishmentService.listRestaurants(token || '');
      const trendingRestaurants = restaurants
        .map(restaurantToTrending)
        .filter(r => r.trendingScore > 0)
        .sort((a, b) => b.trendingScore - a.trendingScore)
        .slice(0, 3);
      return trendingRestaurants;
    } catch {
      return [];
    }
  }
}

/**
 * Obtiene el Top 3 de tours trending desde el backend
 * Endpoint: GET /api/v1/trending_tours
 * Requisito US-08: "Top 3 unicamente"
 */
export async function getTrendingTours(token?: string): Promise<TrendingActivity[]> {
  try {
    const response = await fetch('https://rpletec.fun/api/v1/trending_tours', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    
    if (!response.ok) {
      throw new Error('Error fetching trending tours');
    }
    
    const trendingData = await response.json();
    
    // El backend devuelve: [{ tour_id, total_reviews, avg_rating, score }]
    // Necesitamos obtener los detalles completos de cada tour
    const tourIds = trendingData.map((t: any) => t.tour_id);
    
    if (tourIds.length === 0) {
      return [];
    }
    
    // Obtener todos los tours para encontrar los trending
    const allTours = await establishmentService.listTours(token);
    
    // Filtrar solo los tours que están en la lista de trending y mapear
    const trending = tourIds
      .map((id: number) => {
        const tour = allTours.find(t => t.id === id);
        if (!tour) return null;
        
        const trendingInfo = trendingData.find((t: any) => t.tour_id === id);
        
        return {
          id: tour.id,
          title: tour.title,
          description: tour.description,
          type: 'tour' as const,
          trendingScore: parseFloat(trendingInfo?.score || '0'),
          verified_average_rating: parseFloat(trendingInfo?.avg_rating || '0'),
          verified_reviews_count: trendingInfo?.total_reviews || 0,
          formatted_address: tour.formatted_address,
          latitude: tour.latitude,
          longitude: tour.longitude,
        };
      })
      .filter((t: any) => t !== null) as TrendingActivity[];
    
    return trending;
  } catch (error) {
    console.error('Error obteniendo trending tours:', error);
    // Fallback a cálculo local si el endpoint falla
    try {
      const tours = await establishmentService.listTours(token);
      const trendingTours = tours
        .map(tourToTrending)
        .filter(t => t.trendingScore > 0)
        .sort((a, b) => b.trendingScore - a.trendingScore)
        .slice(0, 3);
      return trendingTours;
    } catch {
      return [];
    }
  }
}

/**
 * Obtiene el Top 3 global desde el backend
 * Endpoint: GET /api/v1/trending
 * Requisito US-08: "Top 3 global"
 */
export async function getTrendingGlobal(token?: string): Promise<TrendingActivity[]> {
  try {
    const response = await fetch('https://rpletec.fun/api/v1/trending', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    
    if (!response.ok) {
      throw new Error('Error fetching trending');
    }
    
    const trendingData = await response.json();
    
    // El backend devuelve: [{ item_id, item_type, total_reviews, avg_rating, score }]
    // Necesitamos obtener los detalles completos de cada establecimiento
    if (trendingData.length === 0) {
      return [];
    }
    
    // Obtener todos los restaurantes y tours
    const [allRestaurants, allTours] = await Promise.all([
      establishmentService.listRestaurants(token || ''),
      establishmentService.listTours(token),
    ]);
    
    // Mapear cada item trending a su información completa
    const trending = trendingData
      .map((item: any) => {
        const isRestaurant = item.item_type === 'restaurant';
        
        if (isRestaurant) {
          const restaurant = allRestaurants.find(r => r.id === item.item_id);
          if (!restaurant) return null;
          
          return {
            id: restaurant.id,
            title: restaurant.title,
            description: restaurant.description || '',
            type: 'restaurant' as const,
            trendingScore: parseFloat(item.score || '0'),
            verified_average_rating: parseFloat(item.avg_rating || '0'),
            verified_reviews_count: item.total_reviews || 0,
            formatted_address: restaurant.formatted_address,
            latitude: restaurant.latitude,
            longitude: restaurant.longitude,
          };
        } else {
          const tour = allTours.find(t => t.id === item.item_id);
          if (!tour) return null;
          
          return {
            id: tour.id,
            title: tour.title,
            description: tour.description,
            type: 'tour' as const,
            trendingScore: parseFloat(item.score || '0'),
            verified_average_rating: parseFloat(item.avg_rating || '0'),
            verified_reviews_count: item.total_reviews || 0,
            formatted_address: tour.formatted_address,
            latitude: tour.latitude,
            longitude: tour.longitude,
          };
        }
      })
      .filter((item: any) => item !== null) as TrendingActivity[];
    
    return trending;
  } catch (error) {
    console.error('Error obteniendo trending global:', error);
    // Fallback a cálculo local si el endpoint falla
    try {
      const [restaurants, tours] = await Promise.all([
        establishmentService.listRestaurants(token || ''),
        establishmentService.listTours(token),
      ]);
      
      const allActivities = [
        ...restaurants.map(restaurantToTrending),
        ...tours.map(tourToTrending),
      ];
      
      const trendingGlobal = allActivities
        .filter(a => a.trendingScore > 0)
        .sort((a, b) => b.trendingScore - a.trendingScore)
        .slice(0, 3);
      
      return trendingGlobal;
    } catch {
      return [];
    }
  }
}

export const trendingService = {
  getTrendingRestaurants,
  getTrendingTours,
  getTrendingGlobal,
};
