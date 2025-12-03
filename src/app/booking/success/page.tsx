'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { CheckCircle, Calendar, Clock, Users, Mail, Phone, CreditCard, MapPin, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/auth-context';
import type { RestaurantReservationResponse } from '@/services/bookingService';

interface SuccessData {
  bookingId: string | number;
  verificationCode?: string;
  reservationData?: RestaurantReservationResponse;
  restaurant?: {
    id: number;
    title: string;
    description: string;
    imageUrl?: string;
  };
  tour?: {
    id: number;
    title: string;
    description: string;
    price: string;
    imageUrl?: string;
  };
  date: string;
  time: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  guests?: number;
  participants?: number;
  specialRequests: string;
  paymentDate: string;
  cardLastDigits: string;
  isTour?: boolean;
  discount?: {
    points: number;
    discount: number;
    amount: number;
    subtotal: number;
    total: number;
  };
}

function SuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUserProfile } = useAuth();
  const [successData, setSuccessData] = useState<SuccessData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const data = searchParams.get('data');
    const id = searchParams.get('id');
    const from = searchParams.get('from');
    
    console.log('[Success] 🔍 Buscando datos de reserva...', { hasData: !!data, hasId: !!id, from });
    console.log('[Success] 🔎 Verificando sessionStorage inmediatamente...');
    
    // Verificar sessionStorage inmediatamente
    const immediateCheck = sessionStorage.getItem('booking_success_data');
    console.log('[Success] � SessionStorage check inmediato:', !!immediateCheck, immediateCheck ? immediateCheck.length : 0, 'chars');
    
    let attemptCount = 0;
    const maxAttempts = 10;
    
    const tryLoadData = () => {
      attemptCount++;
      console.log(`[Success] � Intento ${attemptCount}/${maxAttempts} de cargar datos...`);
      
      try {
        let parsed = null;
        
        // SIEMPRE intentar sessionStorage primero (método más confiable)
        const storedData = sessionStorage.getItem('booking_success_data');
        if (storedData) {
          console.log('[Success] � ✅ Datos encontrados en sessionStorage (', storedData.length, 'chars)');
          parsed = JSON.parse(storedData);
          // Limpiar sessionStorage después de usar
          sessionStorage.removeItem('booking_success_data');
        } 
        // Si no hay en sessionStorage, intentar de URL (fallback)
        else if (data) {
          console.log('[Success] 📦 Parseando datos de URL...');
          parsed = JSON.parse(decodeURIComponent(data));
        }
        
        if (parsed) {
          console.log('[Success] ✅ Datos de reserva cargados exitosamente:', parsed);
          setSuccessData(parsed);
          setIsLoading(false);
          
          // Actualizar perfil para reflejar puntos usados o ganados
          refreshUserProfile();
          return true; // Datos cargados exitosamente
        } else if (attemptCount < maxAttempts) {
          // Reintentar después de un delay
          console.log('[Success] ⏳ Datos no encontrados, reintentando en 100ms...');
          setTimeout(tryLoadData, 100);
          return false;
        } else {
          // Después de todos los intentos, si venimos de payment y hay ID, NO redirigir
          if (from === 'payment' && id) {
            console.error('[Success] ❌ No se encontraron datos después de', maxAttempts, 'intentos, pero viniendo de payment. NO redirigiendo.');
            setIsLoading(false);
            // Mostrar error pero NO redirigir
            return false;
          } else {
            console.warn('[Success] ⚠️ No se encontraron datos de reserva después de', maxAttempts, 'intentos');
            setIsLoading(false);
            setTimeout(() => {
              console.log('[Success] 🔄 Redirigiendo a home...');
              router.push('/');
            }, 2000);
            return false;
          }
        }
      } catch (error) {
        console.error('[Success] ❌ Error al procesar datos de éxito:', error);
        if (attemptCount < maxAttempts) {
          setTimeout(tryLoadData, 100);
          return false;
        } else {
          setIsLoading(false);
          return false;
        }
      }
    };
    
    // Iniciar la carga de datos
    const timeout = setTimeout(tryLoadData, 50);

    return () => clearTimeout(timeout);
  }, [searchParams, router, refreshUserProfile]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatPaymentDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading || !successData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const numberOfPeople = successData.isTour ? (successData.participants || 1) : (successData.guests || 1);
  const subtotalAmount = numberOfPeople * 1.00;
  const totalAmount = successData.discount && typeof successData.discount.total === 'number' 
    ? successData.discount.total 
    : subtotalAmount;

  return (
    <>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          
          #print-content,
          #print-content * {
            visibility: visible;
          }
          
          #print-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 30px 40px;
          }

          @page {
            size: A4;
            margin: 0;
          }

          body {
            background: white !important;
            margin: 0;
            padding: 0;
          }

          h1 { font-size: 24px !important; line-height: 1.2 !important; }
          h2 { font-size: 17px !important; line-height: 1.3 !important; }
          h3 { font-size: 15px !important; line-height: 1.3 !important; }
          p, span { font-size: 11px !important; line-height: 1.4 !important; }
          
          * {
            color: #000 !important;
            border-color: #ddd !important;
          }

          .print-section {
            margin-bottom: 12px !important;
            page-break-inside: avoid;
          }

          button, .no-print {
            display: none !important;
          }

          .print-card {
            border: 1px solid #ddd !important;
            border-radius: 8px !important;
            padding: 12px !important;
            background: #fff !important;
          }

          .print-grid {
            display: grid !important;
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 10px !important;
          }

          .print-header {
            background: linear-gradient(to right, #06b6d4, #14b8a6) !important;
            color: white !important;
            padding: 15px 20px !important;
            border-radius: 10px !important;
            margin-bottom: 15px !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .print-header * {
            color: white !important;
          }

          .print-footer {
            margin-top: 15px !important;
            padding: 12px !important;
            border-top: 2px solid #06b6d4 !important;
            text-align: center !important;
          }

          .print-badge {
            display: inline-block !important;
            background: #10b981 !important;
            color: white !important;
            padding: 4px 10px !important;
            border-radius: 6px !important;
            font-weight: bold !important;
            font-size: 11px !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .print-badge * {
            color: white !important;
          }

          .print-highlight {
            background: #f0f9ff !important;
            padding: 10px !important;
            border-left: 4px solid #06b6d4 !important;
            border-radius: 4px !important;
            margin-top: 10px !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .print-total {
            background: #ecfdf5 !important;
            padding: 12px !important;
            border-radius: 8px !important;
            border: 2px solid #10b981 !important;
            margin-top: 10px !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          img.print-image {
            max-width: 90px !important;
            max-height: 90px !important;
            object-fit: cover !important;
            border-radius: 8px !important;
          }
        }

        @media screen {
          #print-content {
            display: none;
          }
        }
      `}</style>

      <div id="print-content">
        <div className="print-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: '26px', fontWeight: 'bold' }}>
                ✓ Confirmación de Reserva
              </h1>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', opacity: 0.9 }}>
                {successData.isTour ? 'Tour' : 'Restaurante'} • VibeTripFront
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="print-badge">CONFIRMADO</div>
              <p style={{ margin: '6px 0 0 0', fontSize: '13px' }}>
                Reserva #{successData.bookingId}
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '58% 42%', gap: '18px' }}>
          <div>
            <div className="print-card print-section">
              <h2 style={{ margin: '0 0 10px 0', fontSize: '17px', fontWeight: 'bold', color: '#06b6d4' }}>
                {successData.isTour ? '🎫 Detalles del Tour' : '🍽️ Detalles del Restaurante'}
              </h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                {(successData.isTour ? successData.tour?.imageUrl : successData.restaurant?.imageUrl) && (
                  <img
                    src={successData.isTour ? successData.tour?.imageUrl : successData.restaurant?.imageUrl}
                    alt="Imagen"
                    className="print-image"
                    style={{ width: '90px', height: '90px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }}
                  />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ margin: '0 0 6px 0', fontSize: '15px', fontWeight: 'bold' }}>
                    {successData.isTour ? successData.tour?.title : successData.restaurant?.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: '10px', color: '#666', lineHeight: '1.3' }}>
                    {(successData.isTour ? successData.tour?.description : successData.restaurant?.description)?.substring(0, 140)}
                    {((successData.isTour ? successData.tour?.description : successData.restaurant?.description)?.length || 0) > 140 ? '...' : ''}
                  </p>
                </div>
              </div>
            </div>

            <div className="print-card print-section" style={{ marginTop: '12px' }}>
              <h2 style={{ margin: '0 0 10px 0', fontSize: '17px', fontWeight: 'bold', color: '#06b6d4' }}>
                📋 Detalles de la Reserva
              </h2>
              <div className="print-grid">
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '16px' }}>📅</span>
                  <div>
                    <p style={{ margin: 0, fontSize: '9px', color: '#666', fontWeight: 'bold', textTransform: 'uppercase' }}>Fecha</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11px', fontWeight: '600' }}>
                      {formatDate(successData.date)}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '16px' }}>🕒</span>
                  <div>
                    <p style={{ margin: 0, fontSize: '9px', color: '#666', fontWeight: 'bold', textTransform: 'uppercase' }}>Hora</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11px', fontWeight: '600' }}>
                      {successData.time}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '16px' }}>👥</span>
                  <div>
                    <p style={{ margin: 0, fontSize: '9px', color: '#666', fontWeight: 'bold', textTransform: 'uppercase' }}>
                      {successData.isTour ? 'Participantes' : 'Comensales'}
                    </p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11px', fontWeight: '600' }}>
                      {numberOfPeople} persona(s)
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '16px' }}>💳</span>
                  <div>
                    <p style={{ margin: 0, fontSize: '9px', color: '#666', fontWeight: 'bold', textTransform: 'uppercase' }}>Pago</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11px', fontWeight: '600' }}>
                      Tarjeta •••• {successData.cardLastDigits}
                    </p>
                  </div>
                </div>
              </div>

              <div className="print-total">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <p style={{ margin: 0, fontSize: '10px', color: '#666' }}>
                      Precio: $1.00 USD × {numberOfPeople}
                    </p>
                    <p style={{ margin: 0, fontSize: '11px', fontWeight: '600' }}>
                      ${subtotalAmount.toFixed(2)} USD
                    </p>
                  </div>

                  {successData.discount && successData.discount.amount > 0 && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <p style={{ margin: 0, fontSize: '10px', color: '#10b981' }}>
                          Descuento ({successData.discount.discount}%)
                        </p>
                        <p style={{ margin: 0, fontSize: '11px', fontWeight: '600', color: '#10b981' }}>
                          -${successData.discount.amount.toFixed(2)} USD
                        </p>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <p style={{ margin: 0, fontSize: '9px', color: '#666' }}>
                          Puntos usados
                        </p>
                        <p style={{ margin: 0, fontSize: '9px', color: '#666' }}>
                          {successData.discount.points.toLocaleString()} pts
                        </p>
                      </div>
                      <div style={{ borderTop: '1px solid #ddd', marginTop: '4px', paddingTop: '6px' }}></div>
                    </>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <p style={{ margin: 0, fontSize: '10px', fontWeight: 'bold', color: '#10b981' }}>TOTAL PAGADO</p>
                    <p style={{ margin: 0, fontSize: '18px', fontWeight: 'bold', color: '#10b981' }}>
                      ${totalAmount.toFixed(2)} USD
                    </p>
                  </div>

                  {successData.discount && successData.discount.amount > 0 && (
                    <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #ddd' }}>
                      <p style={{ margin: 0, fontSize: '9px', color: '#10b981', textAlign: 'right' }}>
                        Ahorro: ${successData.discount.amount.toFixed(2)} USD
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="print-highlight" style={{ marginTop: '10px' }}>
                <p style={{ margin: 0, fontSize: '9px', fontWeight: 'bold', color: '#06b6d4' }}>
                  ℹ️ Importante:
                </p>
                <p style={{ margin: '4px 0 0 0', fontSize: '9px', color: '#333', lineHeight: '1.4' }}>
                  El monto de reserva se descontará de los gastos del {successData.isTour ? 'tour' : 'restaurante'}.
                  {successData.discount && successData.discount.amount > 0 && (
                    <> El descuento con puntos se aplicará sobre los consumos del establecimiento.</>
                  )}
                </p>
              </div>

              {successData.specialRequests && (
                <div className="print-highlight">
                  <p style={{ margin: 0, fontSize: '9px', fontWeight: 'bold', color: '#06b6d4', textTransform: 'uppercase' }}>
                    Solicitudes especiales:
                  </p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '10px', color: '#333', lineHeight: '1.3' }}>
                    {successData.specialRequests}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="print-card print-section">
              <h2 style={{ margin: '0 0 10px 0', fontSize: '17px', fontWeight: 'bold', color: '#06b6d4' }}>
                👤 Datos del Reservante
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '16px' }}>👤</span>
                  <div>
                    <p style={{ margin: 0, fontSize: '9px', color: '#666', textTransform: 'uppercase' }}>Nombre</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11px', fontWeight: '600' }}>
                      {successData.firstName} {successData.lastName}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '16px' }}>📧</span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p style={{ margin: 0, fontSize: '9px', color: '#666', textTransform: 'uppercase' }}>Email</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '10px', fontWeight: '600', wordBreak: 'break-all' }}>
                      {successData.email}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '16px' }}>📱</span>
                  <div>
                    <p style={{ margin: 0, fontSize: '9px', color: '#666', textTransform: 'uppercase' }}>Teléfono</p>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11px', fontWeight: '600' }}>
                      {successData.phone}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="print-card print-section" style={{ marginTop: '12px' }}>
              <h2 style={{ margin: '0 0 8px 0', fontSize: '15px', fontWeight: 'bold', color: '#06b6d4' }}>
                ⚠️ Información Importante
              </h2>
              <div style={{ fontSize: '10px', lineHeight: '1.5', color: '#333' }}>
                {successData.isTour ? (
                  <>
                    <p style={{ margin: '0 0 4px 0' }}>• Llega 15 minutos antes del inicio</p>
                    <p style={{ margin: '0 0 4px 0' }}>• Cancelación: hasta 24h antes</p>
                    <p style={{ margin: '0 0 4px 0' }}>• Trae tu número de reserva</p>
                    <p style={{ margin: '0' }}>• Verifica el punto de encuentro</p>
                  </>
                ) : (
                  <>
                    <p style={{ margin: '0 0 4px 0' }}>• Llega 10 minutos antes</p>
                    <p style={{ margin: '0 0 4px 0' }}>• Cancelación: hasta 2h antes</p>
                    <p style={{ margin: '0 0 4px 0' }}>• Trae tu número de reserva</p>
                    <p style={{ margin: '0' }}>• Contacta al local si necesitas</p>
                  </>
                )}
              </div>
            </div>

            <div className="print-card print-section" style={{ marginTop: '12px', textAlign: 'center', padding: '15px 12px' }}>
              <p style={{ margin: '0 0 8px 0', fontSize: '11px', fontWeight: 'bold', color: '#06b6d4' }}>
                CÓDIGO DE VERIFICACIÓN
              </p>
              <div style={{
                width: '100px',
                height: '70px',
                margin: '0 auto',
                border: '2px solid #06b6d4',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                fontWeight: 'bold',
                background: '#f0f9ff',
                color: '#06b6d4',
                letterSpacing: '2px'
              }}>
                {successData.verificationCode || String(successData.bookingId).slice(-4)}
              </div>
              <p style={{ margin: '6px 0 0 0', fontSize: '9px', color: '#666', lineHeight: '1.3' }}>
                Muestra este código en el establecimiento
              </p>
            </div>
          </div>
        </div>

        <div className="print-footer">
          <p style={{ margin: '0 0 4px 0', fontSize: '12px', fontWeight: 'bold', color: '#06b6d4' }}>
            ¡Gracias por tu reserva con VibeTripFront!
          </p>
          <p style={{ margin: 0, fontSize: '9px', color: '#666' }}>
            Fecha de pago: {formatPaymentDate(successData.paymentDate)}
          </p>
          <p style={{ margin: '4px 0 0 0', fontSize: '9px', color: '#666' }}>
            info@vibetrip.com • +1 (555) 123-4567 • © 2025 VibeTripFront
          </p>
        </div>
      </div>

      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:py-8">
          <div className="mb-8 text-center">
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-green-100 p-3">
                <CheckCircle className="h-16 w-16 text-green-600" />
              </div>
            </div>
            <h1 className="mb-2 text-3xl font-bold text-foreground lg:text-4xl">
              ¡Reserva Confirmada!
            </h1>
            <p className="text-lg text-muted-foreground">
              Tu reserva ha sido procesada exitosamente
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Número de reserva: <span className="font-mono font-semibold text-foreground">{successData.bookingId}</span>
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>
                    {successData.isTour ? 'Detalles del Tour' : 'Detalles del Restaurante'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4">
                    <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-lg">
                      <Image
                        src={
                          successData.isTour
                            ? (successData.tour?.imageUrl || '/placeholder.svg')
                            : (successData.restaurant?.imageUrl || '/placeholder.svg')
                        }
                        alt={
                          successData.isTour
                            ? (successData.tour?.title || 'Tour')
                            : (successData.restaurant?.title || 'Restaurante')
                        }
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-xl font-bold text-foreground mb-2">
                        {successData.isTour ? successData.tour?.title : successData.restaurant?.title}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {successData.isTour ? successData.tour?.description : successData.restaurant?.description}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Información de tu Reserva</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-start gap-3">
                      <Calendar className="h-5 w-5 text-primary mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Fecha</p>
                        <p className="text-base font-semibold">{formatDate(successData.date)}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Clock className="h-5 w-5 text-primary mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Hora</p>
                        <p className="text-base font-semibold">{successData.time}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Users className="h-5 w-5 text-primary mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">
                          {successData.isTour ? 'Participantes' : 'Comensales'}
                        </p>
                        <p className="text-base font-semibold">
                          {numberOfPeople} {numberOfPeople === 1 ? 'persona' : 'personas'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <CreditCard className="h-5 w-5 text-primary mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Método de pago</p>
                        <p className="text-base font-semibold">
                          Tarjeta •••• {successData.cardLastDigits}
                        </p>
                      </div>
                    </div>
                  </div>

                  <Separator />
                  <div className="bg-muted p-4 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">Precio por persona:</span>
                      <span className="font-medium">$1.00 USD</span>
                    </div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">Cantidad:</span>
                      <span className="font-medium">× {numberOfPeople}</span>
                    </div>

                    {successData.discount && successData.discount.amount > 0 && (
                      <>
                        <Separator className="my-2" />
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-muted-foreground">Subtotal:</span>
                          <span className="font-medium">${subtotalAmount.toFixed(2)} USD</span>
                        </div>
                        <div className="flex items-center justify-between mb-2 text-green-600 dark:text-green-400">
                          <span className="text-sm">Descuento ({successData.discount.discount}%):</span>
                          <span className="font-medium">-${successData.discount.amount.toFixed(2)} USD</span>
                        </div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-muted-foreground">Puntos usados:</span>
                          <span className="text-xs text-muted-foreground">{successData.discount.points.toLocaleString()} pts</span>
                        </div>
                      </>
                    )}

                    <Separator className="my-2" />
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Total Pagado:</span>
                      <span className="text-xl font-bold text-primary">${totalAmount.toFixed(2)} USD</span>
                    </div>

                    {successData.discount && successData.discount.amount > 0 && (
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-muted-foreground">Ahorro total:</span>
                        <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                          ${successData.discount.amount.toFixed(2)} USD
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg border border-blue-200 dark:border-blue-800">
                    <p className="text-xs text-blue-800 dark:text-blue-200">
                      <strong>Importante:</strong> El monto de reserva se descontará de los gastos del {successData.isTour ? 'tour' : 'restaurante'}.
                      {successData.discount && successData.discount.amount > 0 && (
                        <> El descuento con puntos se aplicará sobre los consumos del establecimiento.</>
                      )}
                    </p>
                  </div>

                  {successData.specialRequests && (
                    <>
                      <Separator />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          Solicitudes especiales
                        </p>
                        <p className="text-sm bg-muted p-3 rounded-lg">
                          {successData.specialRequests}
                        </p>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Datos del Reservante</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Users className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Nombre</p>
                        <p className="font-medium">
                          {successData.firstName} {successData.lastName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Mail className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Email</p>
                        <p className="font-medium">{successData.email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Phone className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Teléfono</p>
                        <p className="font-medium">{successData.phone}</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-1 space-y-6">
              {successData.verificationCode && (
                <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/30">
                  <CardHeader>
                    <CardTitle className="text-base text-center">Código de Verificación</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col items-center space-y-3">
                      <div className="bg-white dark:bg-gray-800 border-2 border-primary rounded-xl p-6 shadow-lg">
                        <p className="text-4xl font-bold text-primary tracking-widest font-mono">
                          {successData.verificationCode}
                        </p>
                      </div>
                      <p className="text-xs text-center text-muted-foreground">
                        Muestra este código en el establecimiento
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="bg-primary/5 border-primary/20">
                <CardHeader>
                  <CardTitle className="text-base">Confirmación Enviada</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-start gap-2">
                      <Mail className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium">Email de confirmación</p>
                        <p className="text-xs text-muted-foreground">
                          Enviado a {successData.email}
                        </p>
                      </div>
                    </div>
                    <Separator />
                    <p className="text-xs text-muted-foreground">
                      Fecha de pago: {formatPaymentDate(successData.paymentDate)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => window.print()}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Descargar Confirmación
                </Button>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    if (successData.isTour && successData.tour) {
                      router.push(`/tour/${successData.tour.id}`);
                    } else if (successData.restaurant) {
                      router.push(`/restaurant/${successData.restaurant.id}`);
                    }
                  }}
                >
                  <MapPin className="mr-2 h-4 w-4" />
                  {successData.isTour ? 'Ver Tour' : 'Ver Restaurante'}
                </Button>

                <Button
                  className="w-full"
                  onClick={() => router.push('/')}
                >
                  Volver al Inicio
                </Button>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Información Importante</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    {successData.isTour ? (
                      <>
                        <p>• Llega 15 minutos antes del inicio del tour</p>
                        <p>• Puedes cancelar hasta 24 horas antes para reembolso completo</p>
                        <p>• Trae tu número de reserva</p>
                        <p>• Verifica el punto de encuentro en el email</p>
                      </>
                    ) : (
                      <>
                        <p>• Llega 10 minutos antes de tu reserva</p>
                        <p>• Puedes cancelar hasta 2 horas antes</p>
                        <p>• Trae tu número de reserva</p>
                        <p>• Si tienes alguna consulta, contacta al restaurante</p>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <Card className="mt-8 bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
            <CardContent className="py-6">
              <div className="text-center">
                <h3 className="font-semibold text-lg mb-2">
                  ¡Gracias por tu reserva!
                </h3>
                <p className="text-muted-foreground">
                  Esperamos que disfrutes de una experiencia inolvidable.
                  Si tienes alguna pregunta, no dudes en contactarnos.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
