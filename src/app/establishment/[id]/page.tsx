'use client';

import { useAuth } from '@/contexts/auth-context';
import EstablishmentDashboard from './dashboard-page';

export default function EstablishmentPage() {
  const { user, loading } = useAuth();

  // Show loading while checking auth
  if (loading) {
    return null;
  }

  // Always show the dashboard (handles both company and tourist views internally)
  return <EstablishmentDashboard />;
}

