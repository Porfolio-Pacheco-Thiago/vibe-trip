'use client';

import * as React from 'react';

type AlertVariant = 'secondary' | 'primary' | 'destructive' | 'success' | 'info' | 'warning';
type AlertAppearance = 'solid' | 'outline' | 'light';

export interface AlertItem {
  id: string;
  title?: string;
  description?: string;
  variant?: AlertVariant;
  appearance?: AlertAppearance;
  icon?: React.ReactNode;
  duration?: number;
}

interface AlertContextValue {
  alerts: AlertItem[];
  showAlert: (alert: Omit<AlertItem, 'id'>) => void;
  dismissAlert: (id: string) => void;
}

const AlertContext = React.createContext<AlertContextValue | undefined>(undefined);

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [alerts, setAlerts] = React.useState<AlertItem[]>([]);

  const showAlert = React.useCallback((alert: Omit<AlertItem, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newAlert: AlertItem = {
      id,
      variant: alert.variant || 'secondary',
      appearance: alert.appearance || 'light',
      duration: alert.duration || 5000,
      ...alert,
    };

    setAlerts((prev) => [...prev, newAlert]);

    // Auto dismiss after duration
    if (newAlert.duration && newAlert.duration > 0) {
      setTimeout(() => {
        dismissAlert(id);
      }, newAlert.duration);
    }
  }, []);

  const dismissAlert = React.useCallback((id: string) => {
    setAlerts((prev) => prev.filter((alert) => alert.id !== id));
  }, []);

  return (
    <AlertContext.Provider value={{ alerts, showAlert, dismissAlert }}>
      {children}
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const context = React.useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
}
