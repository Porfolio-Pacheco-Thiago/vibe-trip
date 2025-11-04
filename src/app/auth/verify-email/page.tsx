'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import EmailVerification from '@/components/auth/email-verification';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Alert, AlertIcon, AlertTitle, AlertDescription } from '@/components/ui/alert-1';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState<string | null>(null);
  const [userType, setUserType] = useState<'tourist' | 'establishment'>('tourist');

  useEffect(() => {
    // Get email from URL params
    const emailParam = searchParams.get('email');
    const typeParam = searchParams.get('type');

    if (!emailParam) {
      // If no email in URL, redirect to register
      router.push('/auth/register');
      return;
    }

    setEmail(emailParam);
    if (typeParam === 'establishment' || typeParam === 'tourist') {
      setUserType(typeParam);
    }
  }, [searchParams, router]);

  // Show loading while checking params
  if (!email) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-muted/20 to-background">
        <LoadingSpinner className="size-8" />
      </div>
    );
  }

  const handleVerificationSuccess = () => {
    // Custom success handler if needed
    console.log('✅ Email verified successfully');
  };

  const handleResendSuccess = () => {
    // Custom resend success handler if needed
    console.log('📧 Verification code resent');
  };

  return (
    <EmailVerification
      email={email}
      userType={userType}
      onSuccess={handleVerificationSuccess}
      onResendSuccess={handleResendSuccess}
    />
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-muted/20 to-background">
          <LoadingSpinner className="size-8" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
