// Notification Service for VibeTripFront
// Preparado para endpoints del backend cuando estén disponibles
import { buildApiUrl } from '@/lib/api-config';
import { extractErrorMessageFromResponse } from '@/lib/error-handler';
import type { Notification, NotificationStats } from '@/types/notification';

// Helper para normalizar errores de red
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (err) {
    throw new Error('El servidor no responde. Intente más tarde.');
  }
}

// Mock data para desarrollo mientras el backend no tiene endpoints
const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: 1,
    user_id: 1,
    type: 'reservation_created',
    title: 'Reserva creada',
    message: 'Tu reserva en "La Parrilla Argentina" para el 28 de noviembre ha sido creada exitosamente.',
    is_read: false,
    related_entity_type: 'reservation',
    related_entity_id: 123,
    created_at: new Date(Date.now() - 1000 * 60 * 30).toISOString(), // 30 min ago
  },
  {
    id: 2,
    user_id: 1,
    type: 'review_response_received',
    title: 'Respuesta a tu reseña',
    message: 'El establecimiento "Tour Buenos Aires Esencial" respondió a tu reseña.',
    is_read: false,
    related_entity_type: 'review',
    related_entity_id: 45,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
  },
  {
    id: 3,
    user_id: 1,
    type: 'reservation_confirmed',
    title: 'Reserva confirmada',
    message: 'Tu reserva ha sido confirmada por el establecimiento.',
    is_read: true,
    related_entity_type: 'reservation',
    related_entity_id: 122,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
    read_at: new Date(Date.now() - 1000 * 60 * 60 * 23).toISOString(),
  },
  {
    id: 4,
    user_id: 2, // Owner
    type: 'reservation_received',
    title: 'Nueva reserva',
    message: 'Has recibido una nueva reserva para el 30 de noviembre.',
    is_read: false,
    related_entity_type: 'reservation',
    related_entity_id: 124,
    created_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(), // 15 min ago
  },
  {
    id: 5,
    user_id: 2, // Owner
    type: 'review_received',
    title: 'Nueva reseña',
    message: 'Has recibido una nueva reseña de 5 estrellas en tu restaurante.',
    is_read: false,
    related_entity_type: 'review',
    related_entity_id: 46,
    created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(), // 45 min ago
  },
];

export const notificationService = {
  /**
   * Get all notifications for the authenticated user
   * GET /api/v1/notifications
   * 
   * @param token - Auth token (required)
   * @param unreadOnly - Filter only unread notifications
   * @returns Promise with array of notifications
   */
  getNotifications: async (
    token: string,
    unreadOnly: boolean = false
  ): Promise<Notification[]> => {
    // TODO: Implementar cuando el backend tenga el endpoint
    // Actualmente retorna mock data
    console.log('🔔 [MOCK] Getting notifications (backend endpoint not available yet)');
    
    // Simular delay de red
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Filtrar por usuario actual (en mock usamos user_id 1 para turistas)
    let notifications = MOCK_NOTIFICATIONS.filter(n => n.user_id === 1);
    
    if (unreadOnly) {
      notifications = notifications.filter(n => !n.is_read);
    }
    
    return notifications;
    
    /* Implementación real cuando el backend esté listo:
    const queryParams = unreadOnly ? '?unread_only=true' : '';
    const res = await safeFetch(
      buildApiUrl(`/notifications${queryParams}`),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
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
    */
  },

  /**
   * Get notification statistics (unread count, total count)
   * GET /api/v1/notifications/stats
   * 
   * @param token - Auth token (required)
   * @returns Promise with notification stats
   */
  getNotificationStats: async (token: string): Promise<NotificationStats> => {
    // TODO: Implementar cuando el backend tenga el endpoint
    console.log('🔔 [MOCK] Getting notification stats');
    
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const notifications = MOCK_NOTIFICATIONS.filter(n => n.user_id === 1);
    const unreadCount = notifications.filter(n => !n.is_read).length;
    
    return {
      unread_count: unreadCount,
      total_count: notifications.length,
    };
    
    /* Implementación real:
    const res = await safeFetch(
      buildApiUrl('/notifications/stats'),
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    
    if (!res.ok) {
      throw new Error('Error al obtener estadísticas de notificaciones');
    }
    
    return await res.json() as NotificationStats;
    */
  },

  /**
   * Mark a notification as read
   * PUT /api/v1/notifications/{notification_id}/read
   * 
   * @param notificationId - Notification ID
   * @param token - Auth token (required)
   * @returns Promise<void>
   */
  markAsRead: async (
    notificationId: number,
    token: string
  ): Promise<void> => {
    // TODO: Implementar cuando el backend tenga el endpoint
    console.log(`🔔 [MOCK] Marking notification ${notificationId} as read`);
    
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Actualizar mock data
    const notification = MOCK_NOTIFICATIONS.find(n => n.id === notificationId);
    if (notification) {
      notification.is_read = true;
      notification.read_at = new Date().toISOString();
    }
    
    /* Implementación real:
    const res = await safeFetch(
      buildApiUrl(`/notifications/${notificationId}/read`),
      {
        method: 'PUT',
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
        res.statusText || 'Error al marcar notificación como leída'
      );
      throw new Error(msg);
    }
    */
  },

  /**
   * Mark a notification as unread
   * PUT /api/v1/notifications/{notification_id}/unread
   * 
   * @param notificationId - Notification ID
   * @param token - Auth token (required)
   * @returns Promise<void>
   */
  markAsUnread: async (
    notificationId: number,
    token: string
  ): Promise<void> => {
    // TODO: Implementar cuando el backend tenga el endpoint
    console.log(`🔔 [MOCK] Marking notification ${notificationId} as unread`);
    
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Actualizar mock data
    const notification = MOCK_NOTIFICATIONS.find(n => n.id === notificationId);
    if (notification) {
      notification.is_read = false;
      notification.read_at = undefined;
    }
    
    /* Implementación real:
    const res = await safeFetch(
      buildApiUrl(`/notifications/${notificationId}/unread`),
      {
        method: 'PUT',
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
        res.statusText || 'Error al marcar notificación como no leída'
      );
      throw new Error(msg);
    }
    */
  },

  /**
   * Mark all notifications as read
   * PUT /api/v1/notifications/read-all
   * 
   * @param token - Auth token (required)
   * @returns Promise<void>
   */
  markAllAsRead: async (token: string): Promise<void> => {
    // TODO: Implementar cuando el backend tenga el endpoint
    console.log('🔔 [MOCK] Marking all notifications as read');
    
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Actualizar mock data
    MOCK_NOTIFICATIONS.forEach(n => {
      if (n.user_id === 1) {
        n.is_read = true;
        n.read_at = new Date().toISOString();
      }
    });
    
    /* Implementación real:
    const res = await safeFetch(
      buildApiUrl('/notifications/read-all'),
      {
        method: 'PUT',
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
        res.statusText || 'Error al marcar todas las notificaciones como leídas'
      );
      throw new Error(msg);
    }
    */
  },

  /**
   * Delete a notification
   * DELETE /api/v1/notifications/{notification_id}
   * 
   * @param notificationId - Notification ID
   * @param token - Auth token (required)
   * @returns Promise<void>
   */
  deleteNotification: async (
    notificationId: number,
    token: string
  ): Promise<void> => {
    // TODO: Implementar cuando el backend tenga el endpoint
    console.log(`🔔 [MOCK] Deleting notification ${notificationId}`);
    
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Eliminar de mock data
    const index = MOCK_NOTIFICATIONS.findIndex(n => n.id === notificationId);
    if (index > -1) {
      MOCK_NOTIFICATIONS.splice(index, 1);
    }
    
    /* Implementación real:
    const res = await safeFetch(
      buildApiUrl(`/notifications/${notificationId}`),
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
    */
  },
};
