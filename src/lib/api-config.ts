// Utilidad para obtener la URL base de la API
// Centraliza la configuración de URLs para toda la aplicación

/**
 * Obtiene la URL base de la API desde las variables de entorno
 * @returns URL base de la API (sin trailing slash)
 * @example
 * // En producción: https://rpletec.fun/api/v1
 * // En desarrollo: http://localhost:8000/api/v1
 */
export function getApiBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
  // Eliminar trailing slash si existe
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

/**
 * Construye una URL completa para un endpoint de la API
 * @param endpoint - Ruta del endpoint (debe comenzar con /)
 * @returns URL completa
 * @example
 * buildApiUrl('/activities/') // https://rpletec.fun/api/v1/activities/
 */
export function buildApiUrl(endpoint: string): string {
  const baseUrl = getApiBaseUrl();
  // Asegurar que el endpoint comience con /
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${baseUrl}${normalizedEndpoint}`;
}
