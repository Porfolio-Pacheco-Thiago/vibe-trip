// Mock review data for development
// This will be replaced with actual API calls once endpoints are ready

import type { Review, ReviewListResponse, ReviewSummary } from '@/types/review';

/**
 * Fixed mock reviews data - always returns the same reviews for consistency
 * This matches the structure expected from the API endpoint
 */
const FIXED_MOCK_REVIEWS: Omit<Review, 'restaurant_id' | 'tour_id'>[] = [
  {
    id: 1,
    user_id: 101,
    user_name: 'María González',
    user_email: 'maria.gonzalez@example.com',
    rating: 5,
    title: 'Excelente experiencia',
    description: 'Tuve una experiencia increíble. El servicio fue impecable y la comida estaba deliciosa. Definitivamente volveré. La atención al detalle fue excepcional y el ambiente muy acogedor.',
    is_verified: false,
    created_at: '2024-09-15T10:30:00Z',
    updated_at: '2024-09-15T10:30:00Z',
    likes_count: 42,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 2,
    user_id: 102,
    user_name: 'Carlos Rodríguez',
    user_email: 'carlos.rodriguez@example.com',
    rating: 5,
    title: 'Muy recomendado',
    description: 'Muy buena atención y ambiente agradable. La calidad de los platos superó mis expectativas. Sin duda volveré pronto.',
    is_verified: false,
    created_at: '2024-09-20T14:15:00Z',
    updated_at: '2024-09-20T14:15:00Z',
    likes_count: 38,
    user_liked: true,
    like_id: 2001,
  },
  {
    id: 3,
    user_id: 103,
    user_name: 'Ana Martínez',
    user_email: 'ana.martinez@example.com',
    rating: 4,
    title: 'Súper satisfecho',
    description: 'Excelente lugar para disfrutar con amigos o familia. El personal es muy amable y profesional. La comida estaba deliciosa.',
    is_verified: false,
    created_at: '2024-10-01T09:00:00Z',
    updated_at: '2024-10-01T09:00:00Z',
    likes_count: 25,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 4,
    user_id: 104,
    user_name: 'Luis Fernández',
    user_email: 'luis.fernandez@example.com',
    rating: 5,
    title: 'Volvería sin duda',
    description: 'La mejor experiencia que he tenido. Todo estaba perfecto, desde la comida hasta el servicio. Muy recomendable.',
    is_verified: false,
    created_at: '2024-10-05T18:30:00Z',
    updated_at: '2024-10-05T18:30:00Z',
    likes_count: 51,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 5,
    user_id: 105,
    user_name: 'Laura Sánchez',
    user_email: 'laura.sanchez@example.com',
    rating: 4,
    title: 'Increíble servicio',
    description: 'Recomiendo este lugar sin dudarlo. La calidad y el precio están muy bien balanceados. El servicio fue excelente.',
    is_verified: false,
    created_at: '2024-10-10T12:00:00Z',
    updated_at: '2024-10-10T12:00:00Z',
    likes_count: 19,
    user_liked: true,
    like_id: 2005,
  },
  {
    id: 6,
    user_id: 106,
    user_name: 'Diego Pérez',
    user_email: 'diego.perez@example.com',
    rating: 3,
    title: 'Me encantó',
    description: 'Ambiente relajado y comida excepcional. El menú tiene opciones para todos los gustos. Buena relación calidad-precio.',
    is_verified: false,
    created_at: '2024-10-12T16:45:00Z',
    updated_at: '2024-10-12T16:45:00Z',
    likes_count: 12,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 7,
    user_id: 107,
    user_name: 'Sofía García',
    user_email: 'sofia.garcia@example.com',
    rating: 5,
    title: 'Perfecto para una ocasión especial',
    description: 'Un lugar especial que vale la pena visitar. La atención al detalle es notable. Perfecto para celebrar ocasiones especiales.',
    is_verified: false,
    created_at: '2024-10-15T20:00:00Z',
    updated_at: '2024-10-15T20:00:00Z',
    likes_count: 33,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 8,
    user_id: 108,
    user_name: 'Javier López',
    user_email: 'javier.lopez@example.com',
    rating: 4,
    title: 'Calidad excepcional',
    description: 'Muy satisfecho con la experiencia. El servicio fue rápido y eficiente. La comida de muy buena calidad.',
    is_verified: false,
    created_at: '2024-10-18T11:30:00Z',
    updated_at: '2024-10-18T11:30:00Z',
    likes_count: 28,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 9,
    user_id: 109,
    user_name: 'Carmen Torres',
    user_email: 'carmen.torres@example.com',
    rating: 2,
    title: 'Ambiente acogedor',
    description: 'Comida fresca y sabrosa. El ambiente es perfecto para una cena romántica. Aunque el servicio podría mejorar un poco.',
    is_verified: false,
    created_at: '2024-10-20T19:15:00Z',
    updated_at: '2024-10-20T19:15:00Z',
    likes_count: 5,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 10,
    user_id: 110,
    user_name: 'Miguel Ramírez',
    user_email: 'miguel.ramirez@example.com',
    rating: 4,
    title: 'Comida deliciosa',
    description: 'Excelente relación calidad-precio. El personal está muy bien capacitado. La comida estaba deliciosa.',
    is_verified: false,
    created_at: '2024-10-22T13:00:00Z',
    updated_at: '2024-10-22T13:00:00Z',
    likes_count: 22,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 11,
    user_id: 111,
    user_name: 'Elena Morales',
    user_email: 'elena.morales@example.com',
    rating: 5,
    title: 'Personal muy atento',
    description: 'Un lugar único con un toque especial. La decoración y el ambiente son encantadores. El personal muy atento y profesional.',
    is_verified: false,
    created_at: '2024-10-25T17:30:00Z',
    updated_at: '2024-10-25T17:30:00Z',
    likes_count: 47,
    user_liked: true,
    like_id: 2011,
  },
  {
    id: 12,
    user_id: 112,
    user_name: 'Roberto Jiménez',
    user_email: 'roberto.jimenez@example.com',
    rating: 3,
    title: 'Precio justo',
    description: 'Muy buena experiencia en general. La comida estaba deliciosa y el servicio fue excelente. El precio es justo.',
    is_verified: false,
    created_at: '2024-10-28T15:00:00Z',
    updated_at: '2024-10-28T15:00:00Z',
    likes_count: 15,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 13,
    user_id: 113,
    user_name: 'Patricia Ruiz',
    user_email: 'patricia.ruiz@example.com',
    rating: 4,
    title: 'Ubicación perfecta',
    description: 'Recomiendo este lugar para cualquier ocasión. La calidad es consistente. La ubicación es perfecta y fácil de llegar.',
    is_verified: false,
    created_at: '2024-11-01T12:30:00Z',
    updated_at: '2024-11-01T12:30:00Z',
    likes_count: 31,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 14,
    user_id: 114,
    user_name: 'Fernando Díaz',
    user_email: 'fernando.diaz@example.com',
    rating: 5,
    title: 'Experiencia única',
    description: 'Ambiente acogedor y comida deliciosa. El personal hace que te sientas como en casa. Una experiencia única que repetiré.',
    is_verified: false,
    created_at: '2024-11-03T19:00:00Z',
    updated_at: '2024-11-03T19:00:00Z',
    likes_count: 39,
    user_liked: false,
    like_id: undefined,
  },
  {
    id: 15,
    user_id: 115,
    user_name: 'Isabel Moreno',
    user_email: 'isabel.moreno@example.com',
    rating: 4,
    title: 'Totalmente recomendable',
    description: 'Una experiencia que no olvidaré. Todo estuvo perfecto desde el inicio hasta el final. Totalmente recomendable.',
    is_verified: false,
    created_at: '2024-11-05T14:20:00Z',
    updated_at: '2024-11-05T14:20:00Z',
    likes_count: 27,
    user_liked: false,
    like_id: undefined,
  },
];

/**
 * Generate mock reviews for a restaurant or tour
 * Always returns the same fixed reviews for consistency
 * @param entityId - Restaurant or tour ID
 * @param isTour - Whether this is for a tour
 * @returns Array of mock reviews
 */
function generateMockReviews(
  entityId: number,
  isTour: boolean = false
): Review[] {
  return FIXED_MOCK_REVIEWS.map((review) => ({
    ...review,
    [isTour ? 'tour_id' : 'restaurant_id']: entityId,
  }));
}

/**
 * Calculate review summary from reviews
 */
function calculateSummary(reviews: Review[]): ReviewSummary {
  const total = reviews.length;
  if (total === 0) {
    return {
      total_reviews: 0,
      average_rating: 0,
      rating_distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    };
  }

  const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
  const average = sum / total;

  const distribution: { [key: number]: number } = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviews.forEach((review) => {
    distribution[review.rating] = (distribution[review.rating] || 0) + 1;
  });

  return {
    total_reviews: total,
    average_rating: Math.round(average * 10) / 10, // Round to 1 decimal
    rating_distribution: distribution,
  };
}

/**
 * Get mock reviews for a restaurant
 * Always returns the same fixed reviews for consistency
 */
export function getMockRestaurantReviews(
  restaurantId: number
): ReviewListResponse {
  const reviews = generateMockReviews(restaurantId, false);
  const summary = calculateSummary(reviews);

  return {
    reviews,
    summary,
    total: reviews.length,
  };
}

/**
 * Get mock reviews for a tour
 * Always returns the same fixed reviews for consistency
 */
export function getMockTourReviews(
  tourId: number
): ReviewListResponse {
  const reviews = generateMockReviews(tourId, true);
  const summary = calculateSummary(reviews);

  return {
    reviews,
    summary,
    total: reviews.length,
  };
}

