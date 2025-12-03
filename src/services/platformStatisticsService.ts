import { getApiBaseUrl } from '@/lib/api-config';

export interface PlatformStatistics {
  totalRestaurants: number;
  totalTours: number;
  averageRating: number;
  totalReviews: number;
}

/**
 * Servicio para obtener estadísticas generales de la plataforma
 */
class PlatformStatisticsService {
  private get baseUrl() {
    return getApiBaseUrl();
  }

  /**
   * Obtiene estadísticas generales de la plataforma
   * Calcula valores reales desde los endpoints disponibles
   */
  async getStatistics(): Promise<PlatformStatistics> {
    try {
      // Cargar restaurantes y tours en paralelo
      const [restaurantsRes, toursRes] = await Promise.all([
        fetch(`${this.baseUrl}/restaurants/?skip=0&limit=1000`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        }),
        fetch(`${this.baseUrl}/tours/?skip=0&limit=1000`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        }),
      ]);

      if (!restaurantsRes.ok || !toursRes.ok) {
        throw new Error('Error al obtener estadísticas');
      }

      const restaurants = await restaurantsRes.json();
      const tours = await toursRes.json();

      // Contar totales
      const totalRestaurants = restaurants.length || 0;
      const totalTours = tours.length || 0;

      // Calcular rating promedio y total de reviews
      let totalRating = 0;
      let totalReviews = 0;
      let countWithRating = 0;

      // Sumar ratings de restaurantes
      restaurants.forEach((r: any) => {
        if (r.verified_score && r.verified_score > 0) {
          totalRating += r.verified_score;
          countWithRating++;
        }
        if (r.verified_reviews_count) {
          totalReviews += r.verified_reviews_count;
        }
        if (r.unverified_reviews_count) {
          totalReviews += r.unverified_reviews_count;
        }
      });

      // Sumar ratings de tours
      tours.forEach((t: any) => {
        if (t.verified_score && t.verified_score > 0) {
          totalRating += t.verified_score;
          countWithRating++;
        }
        if (t.verified_reviews_count) {
          totalReviews += t.verified_reviews_count;
        }
        if (t.unverified_reviews_count) {
          totalReviews += t.unverified_reviews_count;
        }
      });

      const averageRating = countWithRating > 0 
        ? parseFloat((totalRating / countWithRating).toFixed(1))
        : 4.5; // Valor por defecto si no hay ratings

      return {
        totalRestaurants,
        totalTours,
        averageRating,
        totalReviews,
      };
    } catch (error) {
      console.error('Error fetching platform statistics:', error);
      // Valores por defecto en caso de error
      return {
        totalRestaurants: 0,
        totalTours: 0,
        averageRating: 4.5,
        totalReviews: 0,
      };
    }
  }
}

export const platformStatisticsService = new PlatformStatisticsService();
