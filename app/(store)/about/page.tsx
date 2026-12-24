import Link from 'next/link'

export default function AboutPage() {
  return <main className="mx-auto max-w-4xl px-4 py-20"><p className="text-sm uppercase tracking-widest text-gold">DLK Spices India</p><h1 className="mt-4 font-serif text-5xl">About us</h1><p className="mt-8 text-lg leading-relaxed text-muted-foreground">Wholesalers and Exporters of quality Spices, Spice oils and Essential oils.</p><p className="mt-4 leading-relaxed text-muted-foreground">Our catalogue brings together familiar spices and Kerala specialities, with names in English and Malayalam.</p><Link href="/contact" className="mt-8 inline-block text-gold underline">Contact us</Link></main>
}
