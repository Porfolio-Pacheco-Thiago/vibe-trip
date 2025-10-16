import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Autenticación - VibeTripFront',
  description: 'Inicia sesión o crea tu cuenta en VibeTripFront',
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
