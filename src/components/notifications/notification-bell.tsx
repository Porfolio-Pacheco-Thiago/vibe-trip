'use client';

import { useState, useEffect } from 'react';
import { Bell, Check, X, Trash2, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { notificationService } from '@/services/notificationService';
import { useAuth } from '@/contexts/auth-context';
import type { Notification } from '@/types/notification';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import Link from 'next/link';

export default function NotificationBell() {
  const { token, user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Determinar el rol del usuario ('tourist' o 'company')
  const userRole: 'tourist' | 'company' = user?.role === 'tourist' ? 'tourist' : 'company';

  // Cargar notificaciones
  const loadNotifications = async () => {
    if (!token || !user) return;
    
    try {
      setLoading(true);
      // Use Promise.allSettled to handle partial failures gracefully
      const [notifsResult, statsResult] = await Promise.allSettled([
        notificationService.getNotifications(token, userRole, false),
        notificationService.getNotificationStats(token, userRole),
      ]);
      
      // Handle notifications result
      if (notifsResult.status === 'fulfilled') {
        setNotifications(notifsResult.value);
      } else {
        console.warn('Failed to load notifications:', notifsResult.reason);
      }
      
      // Handle stats result
      if (statsResult.status === 'fulfilled') {
        setUnreadCount(statsResult.value.unread_count);
      } else {
        console.warn('Failed to load notification stats:', statsResult.reason);
        // If we have notifications but stats failed, try to calculate unread count from notifications
        if (notifsResult.status === 'fulfilled') {
          const unread = notifsResult.value.filter(n => !n.is_read).length;
          setUnreadCount(unread);
        }
      }
    } catch (error) {
      // Fallback error handling for unexpected errors
      console.error('Unexpected error loading notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  // Cargar al montar y cada 30 segundos
  useEffect(() => {
    if (!token || !user) return;
    
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, [token, user, userRole]);

  // Marcar como leída
  const handleMarkAsRead = async (notificationId: number, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (!token || !user) return;
    
    try {
      await notificationService.markAsRead(notificationId, token, userRole);
      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, is_read: true, read_at: new Date().toISOString() } : n
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  // Marcar como no leída
  const handleMarkAsUnread = async (notificationId: number, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (!token || !user) return;
    
    try {
      await notificationService.markAsUnread(notificationId, token, userRole);
      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, is_read: false, read_at: undefined } : n
        )
      );
      setUnreadCount(prev => prev + 1);
    } catch (error) {
      console.error('Error marking as unread:', error);
    }
  };

  // Eliminar notificación
  const handleDelete = async (notificationId: number, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    
    if (!token || !user) return;
    
    try {
      const notification = notifications.find(n => n.id === notificationId);
      await notificationService.deleteNotification(notificationId, token, userRole);
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      
      if (notification && !notification.is_read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  // Marcar todas como leídas
  const handleMarkAllAsRead = async () => {
    if (!token || !user) return;
    
    try {
      await notificationService.markAllAsRead(token, userRole);
      setNotifications(prev =>
        prev.map(n => ({ ...n, is_read: true, read_at: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  // Obtener ícono según tipo de notificación
  const getNotificationIcon = (type: Notification['type']) => {
    const iconClass = "w-4 h-4";
    
    switch (type) {
      case 'reservation_created':
      case 'reservation_received':
        return <span className={`${iconClass} text-green-500`}>📅</span>;
      case 'reservation_confirmed':
        return <span className={`${iconClass} text-blue-500`}>✅</span>;
      case 'reservation_cancelled':
      case 'reservation_cancelled_by_tourist':
        return <span className={`${iconClass} text-red-500`}>❌</span>;
      case 'review_response_received':
      case 'review_received':
        return <span className={`${iconClass} text-purple-500`}>⭐</span>;
      case 'slot_full':
        return <span className={`${iconClass} text-orange-500`}>⚠️</span>;
      default:
        return <span className={iconClass}>🔔</span>;
    }
  };

  // Obtener enlace según la notificación
  const getNotificationLink = (notification: Notification): string => {
    if (notification.related_entity_type === 'reservation' && notification.related_entity_id) {
      return `/tourist/bookings`; // o la ruta específica de la reserva
    }
    if (notification.related_entity_type === 'review' && notification.related_entity_id) {
      return `#`; // Ruta a la reseña específica
    }
    return '#';
  };

  if (!token || !user) return null;

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-semibold">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="end" className="w-96 p-0">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-lg">Notificaciones</h3>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMarkAllAsRead}
              className="text-xs"
            >
              <CheckCheck className="w-4 h-4 mr-1" />
              Marcar todas como leídas
            </Button>
          )}
        </div>

        {/* Notifications List */}
        <ScrollArea className="h-[400px]">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <Bell className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-gray-500 dark:text-gray-400 font-medium">
                No tenés notificaciones
              </p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                Te avisaremos cuando tengas novedades
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {notifications.map((notification) => (
                <Link
                  key={notification.id}
                  href={getNotificationLink(notification)}
                  onClick={(e) => {
                    if (!notification.is_read && token) {
                      handleMarkAsRead(notification.id, e);
                    }
                    setIsOpen(false);
                  }}
                  className={`block p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                    !notification.is_read ? 'bg-blue-50 dark:bg-blue-950/20' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Icon */}
                    <div className="flex-shrink-0 mt-1">
                      {getNotificationIcon(notification.type)}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-gray-900 dark:text-white">
                          {notification.title}
                        </p>
                        {!notification.is_read && (
                          <div className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full mt-1"></div>
                        )}
                      </div>
                      
                      <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 line-clamp-2">
                        {notification.message}
                      </p>
                      
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                        {formatDistanceToNow(new Date(notification.created_at), {
                          addSuffix: true,
                          locale: es,
                        })}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex-shrink-0 flex items-center gap-1">
                      {notification.is_read ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:bg-gray-200 dark:hover:bg-gray-700"
                          onClick={(e) => handleMarkAsUnread(notification.id, e)}
                          title="Marcar como no leída"
                        >
                          <Bell className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:bg-gray-200 dark:hover:bg-gray-700"
                          onClick={(e) => handleMarkAsRead(notification.id, e)}
                          title="Marcar como leída"
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                      )}
                      
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:bg-red-100 dark:hover:bg-red-950/30 hover:text-red-600"
                        onClick={(e) => handleDelete(notification.id, e)}
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Footer */}
        {notifications.length > 0 && (
          <div className="p-3 border-t border-gray-200 dark:border-gray-700 text-center">
            <Button
              variant="ghost"
              size="sm"
              className="text-sm text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300"
              onClick={() => setIsOpen(false)}
            >
              Ver todas las notificaciones
            </Button>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
