'use client'

import { Button } from '@/components/ui/button'

export default function StoreError({ reset }: { reset: () => void }) {
  return <section className="mx-auto max-w-xl space-y-6 px-4 py-24 text-center">
    <h1 className="font-serif text-3xl">We couldn’t load this page</h1>
    <p className="text-muted-foreground">Please try again in a moment.</p>
    <Button className="h-11 px-6" onClick={reset}>Try again</Button>
  </section>
}
