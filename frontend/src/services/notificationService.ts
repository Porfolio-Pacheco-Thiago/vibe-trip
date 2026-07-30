// Notification Service for VibeTripFront - US-70
// Implementación con endpoints reales del backend
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';
import type { Notification, NotificationStats } from '@/types/notification';

// Helper para normalizar errores de red
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (err) {
    // Distinguish between network errors and other errors
    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new Error('No se pudo conectar al servidor. Verifica que el backend está corriendo.');
    }
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

/**
 * Determina el prefijo del endpoint según el rol del usuario
 * - tourist: /api/v1/tourists/notifications
 * - company (owner): /api/v1/establishments/notifications
 */
function getNotificationEndpointPrefix(userRole: 'tourist' | 'company'): string {
  return userRole === 'tourist' 
    ? '/tourists/notifications'
    : '/establishments/notifications';
}

export const notificationService = {
  /**
   * Get all notifications or only unread ones
   * Tourist: GET /api/v1/tourists/notifications OR /api/v1/tourists/notifications/unread
   * Owner: GET /api/v1/establishments/notifications OR /api/v1/establishments/notifications/unread
   * 
   * @param token - Auth token (required)
   * @param userRole - User role ('tourist' or 'company')
   * @param unreadOnly - If true, only fetch unread notifications
   * @returns Promise with array of notifications
   */
  getNotifications: async (
    token: string,
    userRole: 'tourist' | 'company',
    unreadOnly: boolean = false
  ): Promise<Notification[]> => {
    const baseEndpoint = getNotificationEndpointPrefix(userRole);
    const endpoint = unreadOnly ? `${baseEndpoint}/unread` : baseEndpoint;
    
    const res = await safeFetch(
      buildApiUrl(endpoint),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );
    
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener notificaciones'
      );
      throw new Error(msg);
    }
    
    return responseData as Notification[];
  },

  /**
   * Get notification counts (unread and total)
   * Tourist: GET /api/v1/tourists/notifications/count
   * Owner: GET /api/v1/establishments/notifications/count
   * 
   * @param token - Auth token (required)
   * @param userRole - User role ('tourist' or 'company')
   * @returns Promise with notification stats
   */
  getNotificationStats: async (
    token: string,
    userRole: 'tourist' | 'company'
  ): Promise<NotificationStats> => {
    const baseEndpoint = getNotificationEndpointPrefix(userRole);
    
    const res = await safeFetch(
      buildApiUrl(`${baseEndpoint}/count`),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );
    
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al obtener estadísticas de notificaciones'
      );
      throw new Error(msg);
    }
    
    return responseData as NotificationStats;
  },

  /**
   * Toggle notification read status (if read -> unread, if unread -> read)
   * Tourist: PATCH /api/v1/tourists/notifications/{notification_id}
   * Owner: PATCH /api/v1/establishments/notifications/{notification_id}
   * 
   * @param notificationId - Notification ID
   * @param token - Auth token (required)
   * @param userRole - User role ('tourist' or 'company')
   * @returns Promise with updated notification
   */
  toggleReadStatus: async (
    notificationId: number,
    token: string,
    userRole: 'tourist' | 'company'
  ): Promise<Notification> => {
    const baseEndpoint = getNotificationEndpointPrefix(userRole);
    
    const res = await safeFetch(
      buildApiUrl(`${baseEndpoint}/${notificationId}`),
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );
    
    let responseData: unknown = null;
    try {
      responseData = await res.json();
    } catch {}
    
    if (!res.ok) {
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al cambiar estado de notificación'
      );
      throw new Error(msg);
    }
    
    return responseData as Notification;
  },

  /**
   * Mark a notification as read
   * (Helper method that uses toggleReadStatus)
   */
  markAsRead: async (
    notificationId: number,
    token: string,
    userRole: 'tourist' | 'company'
  ): Promise<void> => {
    await notificationService.toggleReadStatus(notificationId, token, userRole);
  },

  /**
   * Mark a notification as unread
   * (Helper method that uses toggleReadStatus)
   */
  markAsUnread: async (
    notificationId: number,
    token: string,
    userRole: 'tourist' | 'company'
  ): Promise<void> => {
    await notificationService.toggleReadStatus(notificationId, token, userRole);
  },

  /**
   * Mark all notifications as read
   * Tourist: PATCH /api/v1/tourists/notifications/read
   * Owner: PATCH /api/v1/establishments/notifications/read
   * 
   * @param token - Auth token (required)
   * @param userRole - User role ('tourist' or 'company')
   * @returns Promise<void>
   */
  markAllAsRead: async (
    token: string,
    userRole: 'tourist' | 'company'
  ): Promise<void> => {
    const baseEndpoint = getNotificationEndpointPrefix(userRole);
    
    const res = await safeFetch(
      buildApiUrl(`${baseEndpoint}/read`),
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );
    
    if (!res.ok) {
      let responseData: unknown = null;
      try {
        responseData = await res.json();
      } catch {}
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al marcar todas las notificaciones como leídas'
      );
      throw new Error(msg);
    }
  },

  /**
   * Delete a notification
   * Tourist: DELETE /api/v1/tourists/notifications/{notification_id}
   * Owner: DELETE /api/v1/establishments/notifications/{notification_id}
   * 
   * @param notificationId - Notification ID
   * @param token - Auth token (required)
   * @param userRole - User role ('tourist' or 'company')
   * @returns Promise<void>
   */
  deleteNotification: async (
    notificationId: number,
    token: string,
    userRole: 'tourist' | 'company'
  ): Promise<void> => {
    const baseEndpoint = getNotificationEndpointPrefix(userRole);
    
    const res = await safeFetch(
      buildApiUrl(`${baseEndpoint}/${notificationId}`),
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    
    if (!res.ok) {
      let responseData: unknown = null;
      try {
        responseData = await res.json();
      } catch {}
      const msg = extractErrorMessageFromResponse(
        responseData,
        res.statusText || 'Error al eliminar notificación'
      );
      throw new Error(msg);
    }
  },
};
