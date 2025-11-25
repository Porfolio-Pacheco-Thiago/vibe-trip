/**
 * Owner Statistics Service
 * Servicio para estadísticas agregadas del propietario
 * Endpoints: /api/v1/ownersstatistics/{owner_id}/*
 */

import { buildApiUrl } from '@/lib/api-config';

// ============================================================================
// TYPES
// ============================================================================

/**
 * Total number of restaurants owned
 */
export interface TotalRestaurantsResponse {
  total_restaurants: number;
}

/**
 * Total number of agencies owned
 */
export interface TotalAgenciesResponse {
  total_agencies: number;
}

/**
 * Total number of reservations across all establishments
 */
export interface TotalReservationsResponse {
  total_reservations: number;
}

/**
 * Total number of attendees across all reservations
 */
export interface TotalAttendeesResponse {
  total_attendees: number;
}

/**
 * Cancelled reservation rate (percentage)
 */
export interface CancelledReservationRateResponse {
  cancelled_rate: number; // Percentage 0-100
}

/**
 * Cancelled and confirmed reservations by establishment
 */
export interface CancelledAndConfirmedByEstablishment {
  establishment_id: number;
  establishment_name: string;
  establishment_type: 'restaurant' | 'tours_agency';
  cancelled: number;
  confirmed: number;
  total: number;
}

/**
 * Most reserved hour of the day
 */
export interface MaxReservedHourResponse {
  hour: number; // 0-23
  count: number;
}

/**
 * Daily mean reservations (promedio de reservas por día)
 */
export interface DailyMeanReservationsResponse {
  daily_mean: number;
}

/**
 * Mean reviews punctuation across all establishments
 */
export interface MeanReviewsPunctuationResponse {
  mean_rating: number;
}

/**
 * Establishment with maximum punctuation
 */
export interface MaxEstablishmentPunctuationResponse {
  establishment_id: number;
  establishment_name: string;
  establishment_type: 'restaurant' | 'tours_agency';
  rating: number;
}

/**
 * Punctuation by establishment
 */
export interface PunctuationByEstablishment {
  establishment_id: number;
  establishment_name: string;
  establishment_type: 'restaurant' | 'tours_agency';
  average_rating: number;
  total_reviews: number;
}

/**
 * Daily attendees (asistentes por día)
 */
export interface DailyAttendeesData {
  date: string; // YYYY-MM-DD
  attendees: number;
}

// ============================================================================
// SERVICE
// ============================================================================

export const ownerStatisticsService = {
  /**
   * GET /api/v1/ownersstatistics/{owner_id}/total_restaurants
   * Get number of restaurants
   */
  getTotalRestaurants: async (
    ownerId: number,
    token: string
  ): Promise<number> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/total_restaurants`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener total de restaurantes');
    }

    const data: TotalRestaurantsResponse = await res.json();
    return data.total_restaurants;
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/total_agencies
   * Get number of agencies
   */
  getTotalAgencies: async (
    ownerId: number,
    token: string
  ): Promise<number> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/total_agencies`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener total de agencias');
    }

    const data: TotalAgenciesResponse = await res.json();
    return data.total_agencies;
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/total_reservations
   * Get number of reservations
   */
  getTotalReservations: async (
    ownerId: number,
    token: string
  ): Promise<number> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/total_reservations`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener total de reservas');
    }

    const data: TotalReservationsResponse = await res.json();
    return data.total_reservations;
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/total_atendees
   * Get number of attendees
   */
  getTotalAttendees: async (
    ownerId: number,
    token: string
  ): Promise<number> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/total_atendees`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener total de asistentes');
    }

    const data: TotalAttendeesResponse = await res.json();
    return data.total_attendees;
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/cancelled_reservation_rate
   * Cancelled reservation rate
   */
  getCancelledReservationRate: async (
    ownerId: number,
    token: string
  ): Promise<number> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/cancelled_reservation_rate`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener tasa de cancelación');
    }

    const data: CancelledReservationRateResponse = await res.json();
    return data.cancelled_rate;
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/cancelled_and_confirmed_by_establishment
   * Cancelled and confirmed by establishment
   */
  getCancelledAndConfirmedByEstablishment: async (
    ownerId: number,
    token: string
  ): Promise<CancelledAndConfirmedByEstablishment[]> => {
    const res = await fetch(
      buildApiUrl(`/ownersstatistics/${ownerId}/cancelled_and_confirmed_by_establishment`),
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener reservas por establecimiento');
    }

    return await res.json();
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/max_reserved_hour
   * Most reserved hour
   */
  getMaxReservedHour: async (
    ownerId: number,
    token: string
  ): Promise<MaxReservedHourResponse | null> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/max_reserved_hour`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener hora más reservada');
    }

    return await res.json();
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/daily_mean_reservations
   * Daily mean reservations
   */
  getDailyMeanReservations: async (
    ownerId: number,
    token: string
  ): Promise<number> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/daily_mean_reservations`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener promedio diario de reservas');
    }

    const data: DailyMeanReservationsResponse = await res.json();
    return data.daily_mean;
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/mean_reviews_punctuation
   * Mean reviews punctuation
   */
  getMeanReviewsPunctuation: async (
    ownerId: number,
    token: string
  ): Promise<number> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/mean_reviews_punctuation`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener puntuación promedio');
    }

    const data: MeanReviewsPunctuationResponse = await res.json();
    return data.mean_rating;
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/max_establishment_punctuation
   * Max establishment punctuation
   */
  getMaxEstablishmentPunctuation: async (
    ownerId: number,
    token: string
  ): Promise<MaxEstablishmentPunctuationResponse | null> => {
    const res = await fetch(
      buildApiUrl(`/ownersstatistics/${ownerId}/max_establishment_punctuation`),
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener establecimiento mejor puntuado');
    }

    return await res.json();
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/punctuation_by_establishment
   * Punctuation by establishment
   */
  getPunctuationByEstablishment: async (
    ownerId: number,
    token: string
  ): Promise<PunctuationByEstablishment[]> => {
    const res = await fetch(
      buildApiUrl(`/ownersstatistics/${ownerId}/punctuation_by_establishment`),
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener puntuación por establecimiento');
    }

    return await res.json();
  },

  /**
   * GET /api/v1/ownersstatistics/{owner_id}/daily_atendees
   * Daily attendees
   */
  getDailyAttendees: async (
    ownerId: number,
    token: string
  ): Promise<DailyAttendeesData[]> => {
    const res = await fetch(buildApiUrl(`/ownersstatistics/${ownerId}/daily_atendees`), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Error al obtener asistentes diarios');
    }

    return await res.json();
  },

  /**
   * Aggregate method: Get all statistics at once
   * Fetches all endpoints in parallel for better performance
   */
  getAllStatistics: async (ownerId: number, token: string) => {
    const [
      totalRestaurants,
      totalAgencies,
      totalReservations,
      totalAttendees,
      cancelledRate,
      cancelledAndConfirmed,
      maxHour,
      dailyMean,
      meanRating,
      maxEstablishment,
      punctuationByEstablishment,
      dailyAttendees,
    ] = await Promise.all([
      ownerStatisticsService.getTotalRestaurants(ownerId, token).catch(() => 0),
      ownerStatisticsService.getTotalAgencies(ownerId, token).catch(() => 0),
      ownerStatisticsService.getTotalReservations(ownerId, token).catch(() => 0),
      ownerStatisticsService.getTotalAttendees(ownerId, token).catch(() => 0),
      ownerStatisticsService.getCancelledReservationRate(ownerId, token).catch(() => 0),
      ownerStatisticsService.getCancelledAndConfirmedByEstablishment(ownerId, token).catch(() => []),
      ownerStatisticsService.getMaxReservedHour(ownerId, token).catch(() => null),
      ownerStatisticsService.getDailyMeanReservations(ownerId, token).catch(() => 0),
      ownerStatisticsService.getMeanReviewsPunctuation(ownerId, token).catch(() => 0),
      ownerStatisticsService.getMaxEstablishmentPunctuation(ownerId, token).catch(() => null),
      ownerStatisticsService.getPunctuationByEstablishment(ownerId, token).catch(() => []),
      ownerStatisticsService.getDailyAttendees(ownerId, token).catch(() => []),
    ]);

    return {
      totalRestaurants,
      totalAgencies,
      totalReservations,
      totalAttendees,
      cancelledRate,
      cancelledAndConfirmed,
      maxHour,
      dailyMean,
      meanRating,
      maxEstablishment,
      punctuationByEstablishment,
      dailyAttendees,
    };
  },
};
