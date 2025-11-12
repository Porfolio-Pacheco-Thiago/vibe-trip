/**
 * Helper utilities for establishment routing
 * Maps establishment types to their correct routes
 * 
 * IMPORTANT: Only two types are used throughout the frontend:
 * - 'restaurant' for restaurants
 * - 'tours_agency' for tours agencies (backend uses 'tours-agencies' endpoint)
 */

export type EstablishmentType = 'restaurant' | 'tours_agency';

/**
 * Get the base route for an establishment based on its type
 * @param type - The establishment type ('restaurant' or 'tours_agency')
 * @returns The base route (e.g., '/restaurant' or '/tours-agency')
 */
export function getEstablishmentBaseRoute(type: EstablishmentType | string): string {
  const normalizedType = type.toLowerCase();
  
  if (normalizedType === 'restaurant') {
    return '/restaurant';
  }
  
  if (normalizedType === 'tours_agency') {
    return '/tours-agency';
  }
  
  // Fallback for unknown types
  console.warn(`Unknown establishment type: ${type}, defaulting to /restaurant`);
  return '/restaurant';
}

/**
 * Get the full route to an establishment's detail page
 * @param id - The establishment ID
 * @param type - The establishment type
 * @param subpath - Optional subpath (e.g., '/profile', '/activities')
 * @returns The full route (e.g., '/restaurant/123/profile')
 */
export function getEstablishmentRoute(
  id: number | string,
  type: EstablishmentType | string,
  subpath: string = ''
): string {
  const cleanSubpath = subpath.startsWith('/') ? subpath : (subpath ? `/${subpath}` : '');
  
  // All routes now use type-specific structure
  const baseRoute = getEstablishmentBaseRoute(type);
  return `${baseRoute}/${id}${cleanSubpath}`;
}

/**
 * Get establishment type from a CompanyEstablishment object
 * @param establishment - The establishment object with a type property
 * @returns The normalized establishment type ('restaurant' or 'tours_agency')
 */
export function getEstablishmentType(establishment: { type: string }): EstablishmentType {
  const normalizedType = establishment.type.toLowerCase();
  
  if (normalizedType === 'restaurant') {
    return 'restaurant';
  }
  
  return 'tours_agency';
}

/**
 * Get the public-facing route for an establishment (always uses type-specific routes)
 * @param id - The establishment ID
 * @param type - The establishment type
 * @returns The public route (e.g., '/restaurant/123' or '/tours-agency/456')
 */
export function getEstablishmentPublicRoute(
  id: number | string,
  type: EstablishmentType | string
): string {
  const baseRoute = getEstablishmentBaseRoute(type);
  return `${baseRoute}/${id}`;
}
