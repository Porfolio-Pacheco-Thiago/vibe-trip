'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface VerifyReservationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservationId: number;
  establishmentId: number;
  reservationType: 'restaurant' | 'tour';
  onVerifySuccess: () => void;
  onVerify: (code: string) => Promise<void>;
}

export default function VerifyReservationModal({
  open,
  onOpenChange,
  reservationId,
  establishmentId,
  reservationType,
  onVerifySuccess,
  onVerify,
}: VerifyReservationModalProps) {
  const [verificationCode, setVerificationCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    // Validate input
    if (!verificationCode.trim()) {
      setError('El código de verificación es requerido');
      return;
    }

    setError(null);
    setIsVerifying(true);

    try {
      await onVerify(verificationCode.toUpperCase());
      onVerifySuccess();
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al verificar la reserva');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleClose = () => {
    if (!isVerifying) {
      setVerificationCode('');
      setError(null);
      onOpenChange(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.toUpperCase();
    setVerificationCode(value);
    // Clear error when user starts typing
    if (error) {
      setError(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !isVerifying) {
      handleVerify();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        onPointerDownOutside={(e) => {
          if (isVerifying) {
            e.preventDefault();
          }
        }}
        onInteractOutside={(e) => {
          if (isVerifying) {
            e.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>Verificar Asistencia</DialogTitle>
          <DialogDescription>
            Ingresa el código de verificación de 4 letras que el cliente recibió por email
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label htmlFor="verification-code" className="text-sm font-medium">
              Código de Verificación
            </label>
            <Input
              id="verification-code"
              type="text"
              placeholder="ABCD"
              value={verificationCode}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              maxLength={4}
              className={`font-mono text-lg tracking-wider uppercase ${
                error ? 'border-destructive' : ''
              }`}
              disabled={isVerifying}
              autoFocus
              aria-invalid={!!error}
            />
            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="text-sm text-muted-foreground space-y-1">
            <p>• El código debe tener exactamente 4 letras</p>
            <p>• Solo se pueden verificar reservas de fechas pasadas</p>
            <p>• La verificación es permanente y no se puede revertir</p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isVerifying}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleVerify}
            disabled={isVerifying || !verificationCode.trim()}
            className="gap-2"
          >
            {isVerifying ? (
              <>
                <LoadingSpinner size="sm" />
                Verificando...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Verificar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
