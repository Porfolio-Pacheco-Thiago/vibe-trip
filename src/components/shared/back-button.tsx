'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface BackButtonProps {
  /**
   * Navigation behavior:
   * - 'back': Uses router.back() to go to previous page
   * - string: Uses Next.js Link to navigate to specific route
   * - function: Custom onClick handler
   */
  to?: 'back' | string | (() => void);
  
  /**
   * Button label text
   * @default "Volver"
   */
  label?: string;
  
  /**
   * Button variant style
   * - 'default': Standard button with hover animations
   * - 'ghost': Ghost button style (semi-transparent)
   * - 'minimal': Minimal text button with no background
   */
  variant?: 'default' | 'ghost' | 'minimal';
  
  /**
   * Additional CSS classes
   */
  className?: string;
  
  /**
   * Show icon before label
   * @default true
   */
  showIcon?: boolean;
  
  /**
   * Icon size
   * @default 'md'
   */
  iconSize?: 'sm' | 'md' | 'lg';
  
  /**
   * Additional margin bottom
   * @default false
   */
  withMarginBottom?: boolean;
}

/**
 * Reusable Back Button Component
 * 
 * Provides a consistent back navigation button across the application
 * with flexible routing options and styling variants.
 * 
 * @example
 * // Navigate back in history
 * <BackButton />
 * 
 * @example
 * // Navigate to specific route
 * <BackButton to="/establishment/activities" label="Volver a Mis Actividades" />
 * 
 * @example
 * // Custom onClick handler
 * <BackButton to={() => console.log('Custom action')} variant="ghost" />
 * 
 * @example
 * // Ghost button variant for forms
 * <BackButton to="/home" label="Cancelar" variant="ghost" />
 */
export function BackButton({
  to = 'back',
  label = 'Volver',
  variant = 'default',
  className,
  showIcon = true,
  iconSize = 'md',
  withMarginBottom = false,
}: BackButtonProps) {
  const router = useRouter();

  // Icon size mapping
  const iconSizeClass = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-6 w-6',
  }[iconSize];

  // Handle click for back navigation or custom function
  const handleClick = () => {
    if (to === 'back') {
      router.back();
    } else if (typeof to === 'function') {
      to();
    }
  };

  // Base styles for all variants
  const baseStyles = cn(
    'flex items-center gap-2 transition-all duration-200 active:scale-95',
    withMarginBottom && 'mb-6'
  );

  // Variant-specific styles
  const variantStyles = {
    default: cn(
      'text-[#333333] hover:text-[#30CFCF] hover:gap-3',
      'group'
    ),
    ghost: cn(
      'hover:bg-muted rounded-md px-3 py-2'
    ),
    minimal: cn(
      'text-foreground hover:text-primary'
    ),
  };

  const iconTransitionStyles = {
    default: 'transition-transform group-hover:-translate-x-1',
    ghost: 'transition-none',
    minimal: 'transition-none',
  };

  // If 'to' is a string (route path), render as Link
  if (typeof to === 'string' && to !== 'back') {
    return (
      <Link href={to} className={cn(baseStyles, className)}>
        {variant === 'ghost' ? (
          <Button variant="ghost" size="sm" className="gap-2">
            {showIcon && <ArrowLeft className={iconSizeClass} />}
            {label}
          </Button>
        ) : (
          <>
            {showIcon && (
              <ArrowLeft 
                className={cn(
                  iconSizeClass, 
                  iconTransitionStyles[variant]
                )} 
              />
            )}
            <span className={variant === 'default' ? 'font-semibold' : 'font-medium'}>
              {label}
            </span>
          </>
        )}
      </Link>
    );
  }

  // Otherwise, render as button
  return (
    <button
      onClick={handleClick}
      className={cn(baseStyles, variantStyles[variant], className)}
    >
      {showIcon && (
        <ArrowLeft 
          className={cn(
            iconSizeClass, 
            iconTransitionStyles[variant]
          )} 
        />
      )}
      <span className={variant === 'default' ? 'font-semibold' : 'font-medium'}>
        {label}
      </span>
    </button>
  );
}
