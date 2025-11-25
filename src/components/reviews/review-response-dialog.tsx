'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';

interface ReviewResponseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (text: string) => Promise<void>;
  reviewTitle?: string;
}

const MAX_RESPONSE_LENGTH = 10000; // Based on backend schema max_length
const MIN_RESPONSE_LENGTH = 1;

export default function ReviewResponseDialog({
  open,
  onOpenChange,
  onSubmit,
  reviewTitle = 'la reseña',
}: ReviewResponseDialogProps) {
  const [responseText, setResponseText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    // Validate
    const trimmedText = responseText.trim();
    
    if (!trimmedText) {
      setError('La respuesta no puede estar vacía');
      return;
    }

    if (trimmedText.length < MIN_RESPONSE_LENGTH) {
      setError(`La respuesta debe tener al menos ${MIN_RESPONSE_LENGTH} carácter`);
      return;
    }

    if (trimmedText.length > MAX_RESPONSE_LENGTH) {
      setError(`La respuesta no puede superar ${MAX_RESPONSE_LENGTH} caracteres`);
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit(trimmedText);
      
      // Reset and close on success
      setResponseText('');
      onOpenChange(false);
    } catch (err) {
      // Error is handled by parent component (will show toast)
      // Just keep dialog open
      setError(err instanceof Error ? err.message : 'Error al publicar la respuesta');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setResponseText('');
    setError(null);
    onOpenChange(false);
  };

  const handleTextChange = (value: string) => {
    setResponseText(value);
    if (error) setError(null); // Clear error on typing
  };

  const charactersRemaining = MAX_RESPONSE_LENGTH - responseText.length;
  const isValid = responseText.trim().length >= MIN_RESPONSE_LENGTH && 
                  responseText.trim().length <= MAX_RESPONSE_LENGTH;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Responder a reseña</DialogTitle>
          <DialogDescription>
            Escribe tu respuesta a "{reviewTitle}". Tu respuesta será visible públicamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Textarea
              value={responseText}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder="Escribe tu respuesta aquí..."
              className="min-h-[150px] resize-y"
              disabled={isSubmitting}
              maxLength={MAX_RESPONSE_LENGTH}
            />
          </div>

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!isValid || isSubmitting}
            className="gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isSubmitting ? 'Publicando...' : 'Publicar respuesta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
