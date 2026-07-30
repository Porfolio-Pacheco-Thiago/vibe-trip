/**
 * Convierte cualquier tipo de error a un mensaje legible
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  
  if (typeof error === 'string') {
    return error;
  }
  
  if (error && typeof error === 'object') {
    // Intentar obtener message property
    if ('message' in error && typeof error.message === 'string') {
      return error.message;
    }
    
    // Intentar obtener description property
    if ('description' in error && typeof error.description === 'string') {
      return error.description;
    }
    
    // Intentar obtener detail property
    if ('detail' in error && typeof error.detail === 'string') {
      return error.detail;
    }
    
    // Intentar obtener response data
    if ('response' in error && error.response && typeof error.response === 'object' && 'data' in error.response) {
      const data = error.response.data;
      if (typeof data === 'string') return data;
      if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
        return data.message;
      }
      if (data && typeof data === 'object' && 'detail' in data && typeof data.detail === 'string') {
        return data.detail;
      }
    }
  }
  
  return 'Error desconocido';
}

/**
 * Helper para extraer mensaje de error de respuesta de API
 * Usado en servicios para normalizar respuestas de error
 */
export function extractErrorMessageFromResponse(
  responseData: unknown,
  fallbackMessage: string
): string {
  if (!responseData || typeof responseData !== 'object') {
    return fallbackMessage;
  }
  
  const data = responseData as Record<string, unknown>;
  
  // Intentar obtener en orden de prioridad
  const message =
    (typeof data.detail === 'string' && data.detail) ||
    (typeof data.error === 'string' && data.error) ||
    (typeof data.message === 'string' && data.message) ||
    fallbackMessage;
  
  return String(message);
}

/**
 * Tipos comunes de error que podría retornar la API
 */
export interface ApiError {
  message?: string;
  detail?: string;
  description?: string;
  status?: number;
}
