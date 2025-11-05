'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';

interface ActivityListLoadingProps {
  viewMode?: 'grid' | 'list';
  count?: number;
}

/**
 * Reusable loading skeleton for activity lists
 * Supports both grid and list view modes
 */
export function ActivityListLoading({ viewMode = 'grid', count = 6 }: ActivityListLoadingProps) {
  if (viewMode === 'list') {
    return (
      <div className="space-y-4">
        {Array.from({ length: Math.min(count, 6) }).map((_, i) => (
          <div
            key={i}
            className="flex gap-4 rounded-xl border border-border bg-card p-5 shadow-md"
          >
            <Skeleton className="flex-shrink-0 w-40 h-32 rounded-lg bg-gray-200 dark:bg-gray-700" />
            <div className="flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <Skeleton className="h-6 w-3/4 bg-gray-200 dark:bg-gray-700" />
                <Skeleton className="h-4 w-full bg-gray-200 dark:bg-gray-700" />
                <Skeleton className="h-4 w-2/3 bg-gray-200 dark:bg-gray-700" />
              </div>
              <div className="flex gap-2 mt-4">
                <Skeleton className="h-9 w-24 bg-gray-200 dark:bg-gray-700" />
                <Skeleton className="h-9 w-28 bg-gray-200 dark:bg-gray-700" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="overflow-hidden shadow-md">
          <Skeleton className="w-full h-56 bg-gray-200 dark:bg-gray-700" />
          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-6 w-3/4 bg-gray-200 dark:bg-gray-700" />
              <Skeleton className="h-4 w-full bg-gray-200 dark:bg-gray-700" />
            </div>
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-16 bg-gray-200 dark:bg-gray-700" />
              <Skeleton className="h-5 w-24 bg-gray-200 dark:bg-gray-700" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-10 w-full bg-gray-200 dark:bg-gray-700" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

interface ActivityFormLoadingProps {
  message?: string;
}

/**
 * Reusable loading state for activity forms
 */
export function ActivityFormLoading({ message = 'Cargando actividad...' }: ActivityFormLoadingProps) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        </div>
        <p className="text-muted-foreground text-sm">{message}</p>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  icon?: React.ReactNode;
}

/**
 * Reusable empty state component
 */
export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  icon,
}: EmptyStateProps) {
  return (
    <Card className="py-12">
      <CardContent className="text-center">
        <div className="mb-4">
          {icon ? (
            <div className="mx-auto w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
              {icon}
            </div>
          ) : (
            <div className="mx-auto w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
              <svg
                className="w-6 h-6 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                />
              </svg>
            </div>
          )}
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {title}
          </h3>
          <p className="text-muted-foreground mb-4">{description}</p>
        </div>
        {actionLabel && actionHref && (
          <a
            href={actionHref}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            {actionLabel}
          </a>
        )}
      </CardContent>
    </Card>
  );
}
