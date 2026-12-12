import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { Sora } from 'next/font/google'
import './globals.css'
import { ToasterLoader } from '@/components/ui/toaster-loader'
import { Navbar } from '@/components/layout/navbar'
import { Footer } from '@/components/layout/footer'
import { LocalizedClerkProvider } from '@/components/layout/localized-clerk-provider'
import { CookieBannerLoader } from '@/components/ui/cookie-banner-loader'
import { AnalyticsScriptsLoader } from '@/components/analytics/analytics-scripts-loader'
import { JsonLd } from '@/components/seo/json-ld'
import { Suspense, lazy } from 'react'
import { CURRENT_BUNNY_THUMBNAIL_HOST } from '@/lib/bunny-thumbnail'
import { MENTORSHIP_CONFIG } from '@/lib/config'
import { CheckoutModeProvider } from '@/components/checkout/checkout-mode'
import { isGuestCheckoutEnabled } from '@/lib/checkout-mode'

// Agentation nur in Development laden (ist devDependency)
const Agentation = process.env.NODE_ENV === 'development' 
  ? lazy(() => import('agentation').then(mod => ({ default: mod.Agentation })))
  : () => null

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  display: 'swap',
})

const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  display: 'swap',
  // Only fetch this face when a page actually renders monospaced text.
  preload: false,
})

const sora = Sora({
  subsets: ['latin'],
  variable: '--font-sora',
  // Landing and Mentorship use their own typefaces. Load Sora only where it is used.
  preload: false,
  weight: ['400', '600', '700'],
})

export const metadata: Metadata = {
  metadataBase: new URL('https://www.price-action-trader.de'),
  title: {
    default: 'PAT Mentorship 2026 | Trading nach ICT Konzepten lernen — Live & auf Deutsch',
    template: '%s | PAT Mentorship',
  },
  description: `Lerne Trading nach ICT Smart Money Konzepten im Live-Mentoring. ${MENTORSHIP_CONFIG.sessionsPerWeek} Sessions pro Woche, auf Deutsch. 130+ Mentees seit 2024. Monatlich kündbar.`,
  keywords: ['ICT Trading', 'Smart Money Concept', 'Price Action Trading', 'Trading Mentoring Deutsch', 'Live Trading lernen', 'ICT auf Deutsch', 'Trading Ausbildung'],
  authors: [{ name: 'Petar', url: 'https://www.price-action-trader.de' }],
  creator: 'Price Action Trader',
  publisher: 'Price Action Trader',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'de_DE',
    url: 'https://www.price-action-trader.de',
    siteName: 'Price Action Trader',
    title: 'PAT Mentorship 2026 | ICT Trading Live & auf Deutsch',
    description: `Lerne Trading nach ICT Smart Money Konzepten im Live-Mentoring. ${MENTORSHIP_CONFIG.sessionsPerWeek} Sessions/Woche, deutschsprachig, monatlich kündbar.`,
    images: [
      {
        url: '/images/pat-banner.jpeg',
        width: 1200,
        height: 630,
        alt: 'PAT Mentorship 2026 — Live Trading Mentoring nach ICT Konzepten',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PAT Mentorship 2026 | ICT Trading Live & auf Deutsch',
    description: 'Live-Mentoring für Trading nach ICT Smart Money Konzepten. 130+ Mentees seit 2024.',
    images: ['/images/pat-banner.jpeg'],
  },
  verification: {
    google: 'A8fxOO5cODNTVq9Gc-qoq97pX1rLML0uwLXhFV6o58g',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/favicon.ico',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <LocalizedClerkProvider>
      <html lang="de" className="h-full scroll-smooth">
        <head>
          <link rel="preconnect" href={`https://${CURRENT_BUNNY_THUMBNAIL_HOST}`} crossOrigin="" />
          <link rel="preconnect" href="https://iframe.mediadelivery.net" crossOrigin="" />
          <JsonLd />
        </head>
        <body className={`${geistSans.variable} ${geistMono.variable} ${sora.variable} font-sans antialiased h-full overflow-x-hidden`}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-900 focus:shadow-lg"
          >
            Zum Inhalt springen
          </a>
          <CheckoutModeProvider guestCheckout={isGuestCheckoutEnabled()}>
            <div className="min-h-full flex flex-col">
              <Navbar />
              <main id="main-content" className="flex-1 min-h-0">
                {children}
              </main>
              <Footer />
            </div>
          </CheckoutModeProvider>
          <ToasterLoader />
          <CookieBannerLoader />
          <AnalyticsScriptsLoader />
          {process.env.NODE_ENV === 'development' && (
            <Suspense fallback={null}>
              <Agentation />
            </Suspense>
          )}
        </body>
      </html>
    </LocalizedClerkProvider>
  )
}
