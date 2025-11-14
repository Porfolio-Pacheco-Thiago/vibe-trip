'use client';

import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export default function TouristLandingPage() {
  const { user, isLoggedIn, loading } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  // Redirect authenticated tourists to dashboard
  useEffect(() => {
    setMounted(true);
    if (!loading) {
      if (isLoggedIn && user?.role === 'tourist') {
        router.push('/tourist/dashboard');
      } else {
        router.push('/auth/login');
      }
    }
  }, [isLoggedIn, user, loading, router]);

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner size="lg" color="#30CFCF" />
      </div>
    );
  }

  return null;
}
