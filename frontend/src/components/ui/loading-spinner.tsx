'use client';

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  color?: string;
  speed?: number;
  className?: string;
  showText?: boolean;
  text?: string;
}

export function LoadingSpinner({
  size = 'md',
  color = 'currentColor',
  speed = 2,
  className,
  showText = false,
  text = 'Cargando...',
}: LoadingSpinnerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const sizeMap = {
    xs: 16,
    sm: 24,
    md: 40,
    lg: 60,
  };

  const containerSizeMap = {
    xs: 'w-4 h-4',
    sm: 'w-6 h-6',
    md: 'w-10 h-10',
    lg: 'w-15 h-15',
  };

  const size_px = sizeMap[size];

  // Prevent hydration mismatch by only rendering on client
  if (!mounted) {
    return (
      <div className={cn('flex flex-col items-center justify-center gap-3', className)}>
        <div 
          className="animate-spin rounded-full border-2 border-current border-t-transparent"
          style={{ width: size_px, height: size_px }}
        />
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col items-center justify-center gap-3', className)} suppressHydrationWarning>
      <svg
        className="spinner-container"
        viewBox="0 0 40 40"
        height={size_px}
        width={size_px}
        suppressHydrationWarning
        style={
          {
            '--uib-size': `${size_px}px`,
            '--uib-color': color,
            '--uib-speed': `${speed}s`,
            '--uib-bg-opacity': '0',
          } as React.CSSProperties
        }
      >
        <circle
          className="spinner-track"
          cx="20"
          cy="20"
          r="17.5"
          pathLength="100"
          strokeWidth="5px"
          fill="none"
        />
        <circle
          className="spinner-car"
          cx="20"
          cy="20"
          r="17.5"
          pathLength="100"
          strokeWidth="5px"
          fill="none"
        />
      </svg>
      {showText && (
        <p className="text-sm text-muted-foreground font-medium" suppressHydrationWarning>{text}</p>
      )}
      <style suppressHydrationWarning>{`
        .spinner-container {
          --uib-size: 40px;
          --uib-color: black;
          --uib-speed: 2s;
          --uib-bg-opacity: 0;
          height: var(--uib-size);
          width: var(--uib-size);
          transform-origin: center;
          animation: spinner-rotate var(--uib-speed) linear infinite;
          will-change: transform;
          overflow: visible;
        }

        .spinner-car {
          fill: none;
          stroke: var(--uib-color);
          stroke-dasharray: 1, 200;
          stroke-dashoffset: 0;
          stroke-linecap: round;
          animation: spinner-stretch calc(var(--uib-speed) * 0.75) ease-in-out infinite;
          will-change: stroke-dasharray, stroke-dashoffset;
          transition: stroke 0.5s ease;
        }

        .spinner-track {
          fill: none;
          stroke: var(--uib-color);
          opacity: var(--uib-bg-opacity);
          transition: stroke 0.5s ease;
        }

        @keyframes spinner-rotate {
          100% {
            transform: rotate(360deg);
          }
        }

        @keyframes spinner-stretch {
          0% {
            stroke-dasharray: 0, 150;
            stroke-dashoffset: 0;
          }
          50% {
            stroke-dasharray: 75, 150;
            stroke-dashoffset: -25;
          }
          100% {
            stroke-dashoffset: -100;
          }
        }
      `}</style>
    </div>
  );
}
