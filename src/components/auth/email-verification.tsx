'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Mail,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Alert, AlertIcon, AlertTitle, AlertDescription } from '@/components/ui/alert-1';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { authService } from '@/services/authService';
import { getErrorMessage } from '@/lib/error-handler';

interface EmailVerificationProps {
  email: string;
  userType?: 'tourist' | 'establishment';
  onSuccess?: () => void;
  onResendSuccess?: () => void;
}

export default function EmailVerification({
  email,
  userType = 'tourist',
  onSuccess,
  onResendSuccess,
}: EmailVerificationProps) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  // Countdown timer for resend button
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [resendCooldown]);

  // Handle verification when code is complete
  const handleVerifyCode = useCallback(
    async (verificationCode: string) => {
      if (verificationCode.length !== 6) return;

      setIsVerifying(true);
      setError(null);

      try {
        console.log('🔍 Attempting verification:', { email, code: verificationCode });
        await authService.verifyEmailCode({
          email,
          code: verificationCode,
        });

        console.log('✅ Verification successful!');
        setSuccess(true);

        // Call onSuccess callback if provided
        if (onSuccess) {
          onSuccess();
        } else {
          // Default behavior: redirect to login after 2 seconds
          setTimeout(() => {
            router.push('/auth/login?verified=true');
          }, 2000);
        }
      } catch (err) {
        const errorMessage = getErrorMessage(err);
        setError(errorMessage);
        setCode(''); // Clear the code on error
      } finally {
        setIsVerifying(false);
      }
    },
    [email, onSuccess, router]
  );

  // Handle code input change
  const handleCodeChange = (value: string) => {
    // Convert to uppercase regardless of CAPS lock state
    const uppercaseValue = value.toUpperCase();
    setCode(uppercaseValue);
    setError(null); // Clear error when user starts typing

    // Auto-verify when code is complete
    if (uppercaseValue.length === 6) {
      handleVerifyCode(uppercaseValue);
    }
  };

  // Handle resend code
  const handleResendCode = async () => {
    if (!canResend || isResending) return;

    setIsResending(true);
    setError(null);

    try {
      await authService.resendVerificationCode(email);

      // Reset cooldown
      setResendCooldown(60);
      setCanResend(false);

      // Call onResendSuccess callback if provided
      if (onResendSuccess) {
        onResendSuccess();
      }
    } catch (err) {
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
    } finally {
      setIsResending(false);
    }
  };

  // Format cooldown time as MM:SS
  const formatCooldown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-muted/20 to-background p-4">
      <Card className="w-full max-w-md border-border/60 shadow-xl backdrop-blur-sm transition-all duration-300 hover:shadow-2xl">
        <CardHeader className="space-y-3 text-center">
          {/* Icon with animation */}
          <div className="mx-auto mb-2 flex size-16 items-center justify-center rounded-full bg-primary/10 transition-all duration-500">
            {success ? (
              <CheckCircle className="size-8 animate-in zoom-in-50 text-[var(--color-success,var(--color-green-500))] duration-500" />
            ) : (
              <Mail className="size-8 animate-pulse text-primary" />
            )}
          </div>

          <CardTitle className="text-2xl font-bold">
            {success ? '¡Verificación exitosa!' : 'Verificá tu email'}
          </CardTitle>

          {!success && (
            <CardDescription className="text-base">
              Enviamos un código de 6 dígitos a{' '}
              <span className="font-semibold text-foreground">{email}</span>
            </CardDescription>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {!success && (
            <>
              {/* OTP Input */}
              <div className="flex flex-col items-center space-y-4">
                <InputOTP
                  maxLength={6}
                  value={code}
                  onChange={handleCodeChange}
                  disabled={isVerifying || success}
                  autoFocus
                  aria-label="Código de verificación"
                >
                  <InputOTPGroup className="gap-2">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                        className="size-12 text-lg font-semibold transition-all duration-200 hover:border-primary/50 sm:size-14 sm:text-xl"
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>

                {/* Loading indicator */}
                {isVerifying && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <LoadingSpinner className="size-4" />
                    <span>Verificando código...</span>
                  </div>
                )}
              </div>

              {/* Error Alert */}
              {error && (
                <Alert
                  variant="destructive"
                  appearance="outline"
                  className="animate-in slide-in-from-top-2 duration-300"
                >
                  <AlertIcon>
                    <AlertCircle />
                  </AlertIcon>
                  <div>
                    <AlertTitle>Error de verificación: {error}</AlertTitle>
                  </div>
                </Alert>
              )}

              {/* Resend Code Section */}
              <div className="space-y-3 rounded-lg border border-border/50 bg-muted/30 p-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="size-4" />
                  <span>¿No recibiste el código?</span>
                </div>

                <Button
                  variant="outline"
                  className="w-full transition-all duration-200"
                  onClick={handleResendCode}
                  disabled={!canResend || isResending}
                >
                  {isResending ? (
                    <>
                      <LoadingSpinner size="xs" className="size-4" />
                      <span>Reenviando...</span>
                    </>
                  ) : canResend ? (
                    <>
                      <RefreshCw className="size-4" />
                      <span>Reenviar código</span>
                    </>
                  ) : (
                    <>
                      <Clock className="size-4" />
                      <span>Reenviar código en {formatCooldown(resendCooldown)}</span>
                    </>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Revisá tu carpeta de spam si no lo encontrás
                </p>
              </div>
            </>
          )}

          {/* Success State */}
          {success && (
            <div className="space-y-4 text-center">
              <Button
                className="w-full transition-all duration-200 hover:scale-[1.02]"
                onClick={() => router.push('/auth/login?verified=true')}
              >
                <span>Ir a inicio de sesión</span>
                <ArrowRight className="size-4" />
              </Button>
            </div>
          )}

          {/* Help text */}
          {!success && (
            <div className="space-y-2 text-center text-xs text-muted-foreground">
              <p>El código expira en 5 minutos</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
