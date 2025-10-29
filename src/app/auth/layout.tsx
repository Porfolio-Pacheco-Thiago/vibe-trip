import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/theme-provider';

export const metadata: Metadata = {
  title: 'Autenticación - VibeTripFront',
  description: 'Inicia sesión o crea tu cuenta en VibeTripFront',
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider
      attribute="class"
      enableSystem
      disableTransitionOnChange
      storageKey="theme"
      defaultTheme="system"
    >
      {children}
    </ThemeProvider>
  );
}
