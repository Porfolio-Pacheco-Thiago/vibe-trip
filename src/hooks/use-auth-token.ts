import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface UseAuthTokenOptions {
  redirectTo?: string;
  required?: boolean;
}

interface UseAuthTokenResult {
  token: string | null;
  loading: boolean;
}

/**
 * Custom hook to manage authentication token
 * Handles token retrieval from localStorage and cookies
 * Optionally redirects if token is not found
 */
export function useAuthToken({
  redirectTo = '/auth/login',
  required = true,
}: UseAuthTokenOptions = {}): UseAuthTokenResult {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getCookie = (name: string): string | null => {
      if (typeof document === 'undefined') return null;
      const match = document.cookie.match(
        new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()\\[\\]\\\\\/\+^])/g, '\\$1') + '=([^;]*)')
      );
      return match ? decodeURIComponent(match[1]) : null;
    };

    const storedToken =
      typeof window !== 'undefined'
        ? localStorage.getItem('access_token')
        : null;

    // Check multiple cookie names for compatibility
    const cookieToken = getCookie('vibetrip_token') || getCookie('access_token');

    const effectiveToken = storedToken || cookieToken;

    if (!effectiveToken && required) {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
      router.push(`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`);
      setLoading(false);
      return;
    }

    setToken(effectiveToken);
    setLoading(false);
  }, [router, redirectTo, required]);

  return { token, loading };
}
