import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { BookingProvider } from "@/contexts/booking-context"
import { AuthProvider } from "@/contexts/auth-context"
import ThemeToggle from "@/components/theme/theme-toggle"
import { Suspense } from "react"

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })

export const metadata: Metadata = {
  title: "VibeTrip - Reserva Actividades",
  description: "Descubre y reserva las mejores actividades",
    generator: 'v0.app'
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <body className={`${inter.variable} font-sans antialiased`}>
        <Suspense fallback={null}>
          <AuthProvider>
            <BookingProvider>
              <ThemeToggle />
              {children}
            </BookingProvider>
          </AuthProvider>
          <Analytics />
        </Suspense>
      </body>
    </html>
  )
}
