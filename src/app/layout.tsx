import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VibeTripFront',
  description: 'Plataforma de viajes estilo TripAdvisor',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  );
}
