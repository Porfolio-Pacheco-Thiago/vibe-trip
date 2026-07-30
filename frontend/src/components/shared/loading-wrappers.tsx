'use client';

import { LoadingSpinner } from '@/components/ui/loading-spinner';

interface PageLoadingProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Reusable full-page loading component
 * Used across authentication and data loading scenarios
 */
export function PageLoading({ 
  message = 'Cargando...', 
  size = 'lg' 
}: PageLoadingProps) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <LoadingSpinner size={size} color="#30CFCF" />
        {message && (
          <p className="text-muted-foreground text-sm animate-pulse">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

interface CenteredLoadingProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

/**
 * Centered loading component for sections/containers
 */
export function CenteredLoading({ 
  message,
  size = 'md',
  showText = true 
}: CenteredLoadingProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <LoadingSpinner 
        size={size} 
        color="#30CFCF" 
        showText={showText}
        text={message}
      />
    </div>
  );
}

interface InlineLoadingProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Inline loading component for buttons and small areas
 */
export function InlineLoading({ message, size = 'sm' }: InlineLoadingProps) {
  return (
    <div className="flex items-center gap-2">
      <LoadingSpinner size={size} color="currentColor" />
      {message && <span className="text-sm">{message}</span>}
    </div>
  );
}
