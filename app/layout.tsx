import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { SiteHeader } from '@/components/public/site-header'
import { SiteFooter } from '@/components/public/site-footer'
import { I18nProvider } from '@/lib/i18n/context'
import { CityProvider } from '@/lib/context/city-context'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: {
    default: 'Bas.my · Perancang perjalanan awam untuk Kelantan',
    template: '%s · Bas.my',
  },
  description:
    'Bas.my membantu anda merancang perjalanan bas di Kelantan dan wilayah sekitarnya dengan laluan, jadual, dan hentian terperinci.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-[#050611] text-white antialiased`}>
        <I18nProvider>
          <CityProvider>
            <div className="relative flex min-h-screen flex-col">
              <SiteHeader />
              <main className="flex-1">{children}</main>
              <SiteFooter />
            </div>
          </CityProvider>
        </I18nProvider>
      </body>
    </html>
  )
}
