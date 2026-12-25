'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { lowestPrice, recommendProductsForQuery, matchesProductSearch } from '@/lib/catalogue/helpers'
import { useCatalogue } from '@/lib/catalogue/context'
import { formatINR } from '@/lib/pricing'
import type { Product } from '@/lib/types'

type Msg = { role: 'user' | 'assistant'; text: string; products?: Product[] }

/**
 * Preview-mode responder. When the backend is ready, replace `reply` with a
 * call to a server route (e.g. POST /api/assistant) using the AI SDK — keep
 * the provider key on the server, never in this component.
 */
function reply(products: Product[], input: string): Msg {
  const pick = (...terms: string[]) => terms.map((term) => products.find((p) => matchesProductSearch(p, term))).filter((p): p is Product => !!p)
  const q = input.toLowerCase()
  const recommendations = recommendProductsForQuery(products, input)
  const namedProduct = recommendations[0]
  if (namedProduct)
    return {
      role: 'assistant',
      text: `I found ${namedProduct.name} (${namedProduct.nameMl}). Product details, variants and availability are shown when configured by DLK.`,
      products: recommendations,
    }
  if (/fish|meen|മീൻ/.test(q))
    return { role: 'assistant', text: 'For a classic Kerala meen curry, pair smoky kudampuli with our fish curry masala, a pinch of fenugreek and fresh curry leaves.', products: pick('Kudampuli', 'Fish Curry Masala', 'Fenugreek') }
  if (/chicken|kozhi/.test(q))
    return { role: 'assistant', text: 'A nadan chicken curry comes alive with Kerala chicken masala, freshly crushed kurumulaku and a little fennel.', products: pick('Kerala Chicken Masala', 'Kurumulaku', 'Fennel') }
  if (/sambar|rasam|tamarind|puli/.test(q))
    return { role: 'assistant', text: 'Sambar and rasam need valan puli for tang, plus sambar powder, mustard seeds and curry leaves for tempering.', products: pick('Valan Puli', 'Sambar Powder', 'Mustard') }
  if (/biriyani|biryani|pulao/.test(q))
    return { role: 'assistant', text: 'For biriyani, layer whole elam, cloves and cinnamon with a spoon of garam masala at the end.', products: pick('Elam', 'Cloves', 'Cinnamon', 'Garam Masala') }
  if (/chai|tea|coffee|kaapi|ginger|chukku/.test(q))
    return { role: 'assistant', text: 'Chukku kaapi or masala chai: dry ginger, a crushed cardamom pod and a few peppercorns make a warming cup.', products: pick('Chukku', 'Elam', 'Kurumulaku') }
  if (/store|storage|fresh/.test(q))
    return { role: 'assistant', text: 'Keep spices in an airtight container in a cool, dry place away from sunlight and moisture. Whole spices hold aroma longer — grind just before use.' }
  if (/order|track|deliver/.test(q))
    return { role: 'assistant', text: 'Online ordering and delivery tracking are being set up. Please contact DLK for order enquiries.' }
  if (/kerala|special|traditional/.test(q))
    return { role: 'assistant', text: 'Our Kerala essentials: kurumulaku (black pepper), elam (cardamom), chukku (dry ginger), kudampuli and valan puli.', products: pick('Kurumulaku', 'Elam', 'Chukku', 'Kudampuli') }
  return {
    role: 'assistant',
    text: 'I can suggest spices for a dish, share storage tips, or help you find a product. Try “What do I need for fish curry?”',
  }
}

const SUGGESTIONS = ['Spices for Kerala fish curry', 'What goes into biriyani?', 'How to store spices?', 'Show Kerala specialities']

export function SpiceAssistant() {
  const { products } = useCatalogue()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: 'assistant', text: 'Namaskaram! I’m the DLK spice guide. Ask me which spices to use for a dish, or how to store them.' },
  ])
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs])

  const send = (text: string) => {
    if (!text.trim()) return
    setMsgs((m) => [...m, { role: 'user', text }, reply(products, text)])
    setInput('')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="spice-assistant"
        aria-label={open ? 'Close spice assistant' : 'Open spice assistant'}
        className="fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full border border-gold/60 bg-primary text-primary-foreground shadow-xl transition-transform hover:scale-105"
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>

      {open && (
        <section
          id="spice-assistant"
          aria-label="DLK spice assistant"
          className="fixed bottom-24 right-4 z-40 flex h-[min(560px,75vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl"
        >
          <header className="kerala-lattice flex flex-col gap-0.5 border-b border-border bg-charcoal px-4 py-3">
            <h2 className="font-serif text-lg text-gold">DLK Spice Guide</h2>
            <p className="text-xs text-muted-foreground">Preview mode · AI connects via secure backend</p>
          </header>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex flex-col gap-2'}>
                <p
                  className={
                    m.role === 'user'
                      ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground'
                      : 'max-w-[90%] rounded-2xl rounded-bl-sm bg-secondary px-3 py-2 text-sm leading-relaxed'
                  }
                >
                  {m.text}
                </p>
                {m.products && (
                  <ul className="flex flex-col gap-1.5">
                    {m.products.map((p) => (
                      <li key={p.id}>
                        <Link href={`/product/${p.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg border border-border p-2 hover:border-gold">
                          <Image src={p.images[0] || '/placeholder.svg'} alt="" width={40} height={40} className="rounded object-cover" />
                          <span className="flex flex-1 flex-col text-xs">
                            <span className="text-sm">{p.localName ?? p.name}</span>
                            <span className="text-gold" lang="ml">
                              {p.nameMl}
                            </span>
                          </span>
                          <span className="text-xs text-muted-foreground">{lowestPrice(p) === null ? 'Details pending' : formatINR(lowestPrice(p)!)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {msgs.length === 1 && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-border px-3 py-1 text-xs hover:border-gold hover:text-gold">
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
            className="flex gap-2 border-t border-border p-3"
          >
            <label htmlFor="assistant-input" className="sr-only">
              Ask about spices
            </label>
            <input
              id="assistant-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault()
              }}
              placeholder="Ask about a dish or spice…"
              className="h-10 flex-1 rounded-md border border-input bg-secondary px-3 text-sm outline-none focus:border-gold"
            />
            <Button type="submit" size="icon" className="size-10" aria-label="Send">
              <Send />
            </Button>
          </form>
        </section>
      )}
    </>
  )
}
