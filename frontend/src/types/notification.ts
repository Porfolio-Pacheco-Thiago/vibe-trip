// Types for Notifications System

export type NotificationType = 
  // Turista notifications
  | 'reservation_created'
  | 'reservation_confirmed' 
  | 'reservation_cancelled'
  | 'review_response_received'
  // Owner notifications
  | 'reservation_received'
  | 'reservation_cancelled_by_tourist'
  | 'slot_full'
  | 'review_received';

export interface Notification {
  id: number;
  user_id: number;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  related_entity_type?: 'reservation' | 'review' | 'restaurant' | 'tour';
  related_entity_id?: number;
  created_at: string;
  read_at?: string;
}

export interface NotificationCreate {
  type: NotificationType;
  title: string;
  message: string;
  related_entity_type?: 'reservation' | 'review' | 'restaurant' | 'tour';
  related_entity_id?: number;
}

export interface NotificationStats {
  unread_count: number;
  total_count: number;
}
