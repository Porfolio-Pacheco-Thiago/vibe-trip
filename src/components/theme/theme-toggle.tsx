'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTheme } from 'next-themes';

type ThemeToggleProps = {
  floating?: boolean;
  className?: string;
};

export default function ThemeToggle({
  floating = true,
  className,
}: ThemeToggleProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const toggleTheme = () => {
    const current = (theme ?? resolvedTheme) === 'dark' ? 'dark' : 'light';
    setTheme(current === 'light' ? 'dark' : 'light');
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className={cn(
        'group h-9 w-9 rounded-full border-0 bg-transparent p-0 shadow-none hover:bg-transparent active:scale-95 transition',
        floating && 'fixed right-4 top-4 z-50',
        className
      )}
      aria-label="Cambiar tema"
      aria-pressed={(theme ?? resolvedTheme) === 'dark'}
      title="Cambiar tema"
    >
      {mounted ? (
        <span className="relative inline-block h-5 w-5">
          <Moon
            className={cn(
              'absolute inset-0 h-5 w-5 text-foreground transition-all duration-300 ease-out',
              (theme ?? resolvedTheme) === 'light'
                ? 'opacity-100 rotate-0 scale-100'
                : 'opacity-0 -rotate-90 scale-75',
              'group-active:rotate-180'
            )}
          />
          <Sun
            className={cn(
              'absolute inset-0 h-5 w-5 text-foreground transition-all duration-300 ease-out',
              (theme ?? resolvedTheme) === 'dark'
                ? 'opacity-100 rotate-0 scale-100'
                : 'opacity-0 rotate-90 scale-75',
              'group-active:rotate-180'
            )}
          />
        </span>
      ) : null}
    </Button>
  );
}
