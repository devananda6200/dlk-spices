import { Header } from '@/components/site/header'
import { Footer } from '@/components/site/footer'
import { CartDrawer } from '@/components/cart/cart-drawer'
import { SpiceAssistant } from '@/components/assistant/spice-assistant'
import { CatalogueProvider } from '@/lib/catalogue/context'
import { getPublicCatalogue } from '@/lib/server/catalogue'
import type { Category, Product } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  let catalogue: { products: Product[]; categories: Category[] } = { products: [], categories: [] }
  let error: string | null = null
  try { catalogue = await getPublicCatalogue() }
  catch { error = 'The catalogue is temporarily unavailable. Please try again shortly.' }
  return (
    <CatalogueProvider {...catalogue} error={error}>
      <Header />
      {error && <p role="status" className="border-b border-border bg-secondary px-4 py-4 text-center text-sm">{error}</p>}
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <Footer />
      <CartDrawer />
      <SpiceAssistant />
    </CatalogueProvider>
  )
}
