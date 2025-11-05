import type React from 'react';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { BookingProvider } from '@/contexts/booking-context';
import { AuthProvider } from '@/contexts/auth-context';
import { AlertProvider } from '@/hooks/use-alert';
import { Navbar } from '@/components/layout/navbar';
import Footer from '@/components/layout/footer';
import { Suspense } from 'react';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/toaster';
import { AlertContainer } from '@/components/ui/alert-container';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'VibeTrip',
  description: 'Descubre y reserva las mejores actividades',
  generator: 'v0.app',
  icons: {
    icon: [{ url: '/images/logo_sin_texto_celeste.png' }],
    apple: [{ url: '/images/logo_sin_texto_celeste.png' }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className="bg-background text-foreground"
    >
      <body className={`${inter.variable} font-sans antialiased`}>
        <Suspense fallback={null}>
          <AuthProvider>
            <BookingProvider>
              <AlertProvider>
                <ThemeProvider
                  attribute="class"
                  enableSystem
                  disableTransitionOnChange
                  storageKey="theme"
                  defaultTheme="system"
                >
                  <Navbar />
                  {children}
                  <Footer />
                  <Toaster />
                  <AlertContainer />
                </ThemeProvider>
              </AlertProvider>
            </BookingProvider>
          </AuthProvider>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
