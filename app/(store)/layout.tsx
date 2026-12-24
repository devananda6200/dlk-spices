import { Header } from '@/components/site/header'
import { Footer } from '@/components/site/footer'
import { CartDrawer } from '@/components/cart/cart-drawer'
import { SpiceAssistant } from '@/components/assistant/spice-assistant'

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <Footer />
      <CartDrawer />
      <SpiceAssistant />
    </>
  )
}
