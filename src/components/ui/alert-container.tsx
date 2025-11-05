'use client';

import { useAlert } from '@/hooks/use-alert';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/ui/alert-1';
import { CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';

export function AlertContainer() {
  const { alerts, dismissAlert } = useAlert();

  if (alerts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-3 max-w-md w-full sm:w-auto pointer-events-none">
      {alerts.map((alert) => {
        // Determinar el ícono según el variant
        let icon = alert.icon;
        if (!icon) {
          switch (alert.variant) {
            case 'success':
              icon = <CheckCircle2 className="w-5 h-5" />;
              break;
            case 'destructive':
              icon = <AlertCircle className="w-5 h-5" />;
              break;
            case 'warning':
              icon = <AlertTriangle className="w-5 h-5" />;
              break;
            case 'info':
              icon = <Info className="w-5 h-5" />;
              break;
            default:
              icon = <Info className="w-5 h-5" />;
          }
        }

        return (
          <div
            key={alert.id}
            className="pointer-events-auto animate-in slide-in-from-top-5 fade-in duration-300"
          >
            <Alert
              variant={alert.variant}
              appearance={alert.appearance}
              size="md"
              close
              onClose={() => dismissAlert(alert.id)}
            >
              <AlertIcon>{icon}</AlertIcon>
              <AlertContent>
                {alert.title && <AlertTitle>{alert.title}</AlertTitle>}
                {alert.description && <AlertDescription>{alert.description}</AlertDescription>}
              </AlertContent>
            </Alert>
          </div>
        );
      })}
    </div>
  );
}
