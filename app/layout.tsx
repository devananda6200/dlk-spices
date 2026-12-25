import { SiteAnalytics } from '@/components/site/site-analytics'
import type { Metadata, Viewport } from 'next'
import { Manrope, Marcellus, Noto_Sans_Malayalam } from 'next/font/google'
import { StoreProvider } from '@/lib/store'
import { Toaster } from '@/components/ui/sonner'
import { BRAND } from '@/lib/brand'
import './globals.css'

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' })
const marcellus = Marcellus({ subsets: ['latin'], weight: '400', variable: '--font-marcellus' })
const malayalam = Noto_Sans_Malayalam({ subsets: ['malayalam'], variable: '--font-malayalam' })

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} — ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Premium Kerala spices — black pepper, cardamom, chukku, kudampuli, valan puli, masalas and more. Bringing the rich aroma, tradition and flavour of Kerala's finest spices to your kitchen.",
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#1b1b1b',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`bg-background ${manrope.variable} ${marcellus.variable} ${malayalam.variable}`}
    >
      <body className="antialiased">
        <StoreProvider>
          {children}
          <Toaster position="bottom-left" />
        </StoreProvider>
        {process.env.NODE_ENV === 'production' && <SiteAnalytics />}
      </body>
    </html>
  )
}
