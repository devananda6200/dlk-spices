'use client'

import Image from 'next/image'
import { useRef, useState } from 'react'
import { ImagePlus, Upload, X, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PRODUCT_PHOTOS } from '@/lib/catalogue/templates'
import { IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '@/lib/catalogue/images'
import { isAllowedImage } from '@/lib/catalogue/validation'
import { supabase } from '@/lib/supabase'

export function ProductPhotos({ images, onChange, onUploadingChange, disabled }: {
  images: string[]; onChange: (images: string[]) => void; onUploadingChange: (uploading: boolean) => void; disabled: boolean
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [links, setLinks] = useState('')
  const busy = disabled || uploading

  const add = (src: string) => {
    if (images.includes(src)) return
    if (images.length >= 8) { setError('A product can have up to 8 photos.'); return }
    setError(''); onChange([...images, src])
  }

  return <section aria-labelledby="product-photos" className="space-y-4 rounded-xl border border-border p-5">
    <div className="flex items-center gap-3"><ImagePlus className="size-5 text-gold" aria-hidden /><h3 id="product-photos" className="font-serif text-2xl">Product photos</h3></div>
    <p className="text-sm text-muted-foreground">The first photo is the cover shown in the shop. Choose an existing photo or upload your own.</p>
    <div className="flex flex-wrap gap-3">
      {images.map((src, index) => <div key={src} className="w-32 overflow-hidden rounded-lg border border-border bg-background">
        <Image src={src} alt={`Product photo ${index + 1}`} width={128} height={128} className="aspect-square w-full object-cover" />
        <div className="flex items-center justify-between gap-1 px-2 text-xs">
          {index === 0 ? <span className="text-gold">Cover</span> : <button type="button" disabled={busy} className="flex min-h-11 items-center gap-1 text-gold" onClick={() => onChange([src, ...images.filter((image) => image !== src)])}><ArrowLeft className="size-3" aria-hidden />Cover</button>}
          <button type="button" className="flex size-11 items-center justify-center" disabled={busy} aria-label={`Remove photo ${index + 1}`} onClick={() => onChange(images.filter((image) => image !== src))}><X className="size-4" /></button>
        </div>
      </div>)}
      {!images.length && <div className="flex min-h-32 w-full items-center justify-center rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">No photo yet. Add one below to replace the storefront placeholder.</div>}
    </div>
    <input ref={fileInput} className="sr-only" type="file" multiple accept={IMAGE_MIME_TYPES.join(',')} aria-label="Upload product photos" disabled={busy || images.length >= 8} onChange={async (event) => {
      const files = Array.from(event.target.files ?? [])
      event.target.value = ''
      if (!files.length) return
      setError('')
      if (images.length + files.length > 8) { setError('A product can have up to 8 photos.'); return }
      if (files.some((file) => !(IMAGE_MIME_TYPES as readonly string[]).includes(file.type) || !file.size || file.size > MAX_IMAGE_BYTES)) {
        setError('Choose PNG, JPEG or WebP files, each smaller than 4 MB.'); return
      }
      setUploading(true); onUploadingChange(true)
      const next = [...images]
      try {
        const { data, error: authError } = await supabase.auth.getSession()
        if (authError || !data.session) throw new Error('Sign in again before uploading photos.')
        for (const file of files) {
          const response = await fetch('/api/admin/images', { method: 'POST', headers: { Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': file.type }, body: file })
          const result = await response.json()
          if (!response.ok) throw new Error(result.error ?? 'Could not upload photo.')
          next.push(result.url)
        }
      } catch (e) { setError(e instanceof Error ? e.message : 'Could not upload photo.') }
      finally {
        if (next.length !== images.length) onChange(next)
        setUploading(false); onUploadingChange(false)
      }
    }} />
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" className="h-11 px-4" disabled={busy || images.length >= 8} onClick={() => fileInput.current?.click()}><Upload className="size-4" />{uploading ? 'Uploading…' : 'Upload photos'}</Button>
      <span className="text-xs text-muted-foreground">PNG, JPEG or WebP · up to 4 MB each · {images.length}/8 photos</span>
    </div>
    <details className="rounded-lg border border-border">
      <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-medium text-gold">Choose from existing spice photos</summary>
      <div className="space-y-4 border-t border-border p-4">
        <label className="block text-sm">Find a photo<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} className="mt-2 h-11 w-full rounded-md border border-input bg-secondary px-3 outline-none focus-visible:ring-2 focus-visible:ring-gold" /></label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PRODUCT_PHOTOS.filter((photo) => photo.label.toLowerCase().includes(query.toLowerCase())).map((photo) => <button key={photo.src} type="button" disabled={busy || images.includes(photo.src) || images.length >= 8} onClick={() => add(photo.src)} className="overflow-hidden rounded-lg border border-border text-left focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50">
            <Image src={photo.src} alt="" width={160} height={160} className="aspect-square w-full object-cover" />
            <span className="block min-h-11 p-2 text-xs">{photo.label}{images.includes(photo.src) ? ' · Selected' : ''}</span>
          </button>)}
        </div>
      </div>
    </details>
    <details>
      <summary className="min-h-11 cursor-pointer py-3 text-sm text-muted-foreground">Add photos by URL (optional)</summary>
      <label className="block text-sm">One image URL or /images/ path per line<textarea className="mt-2 w-full rounded-md border border-input bg-secondary p-3 text-sm" rows={3} value={links} onChange={(event) => setLinks(event.target.value)} /></label>
      <Button type="button" variant="outline" className="mt-2 h-11" disabled={busy || !links.trim()} onClick={() => {
        const next = [...new Set([...images, ...links.split('\n').map((line) => line.trim()).filter(Boolean)])]
        if (next.length > 8) { setError('A product can have up to 8 photos.'); return }
        if (next.some((url) => !isAllowedImage(url, process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''))) { setError('Use a local /images/ path or a public product-images URL from this Supabase project.'); return }
        onChange(next); setLinks(''); setError('')
      }}>Add image links</Button>
    </details>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>
}
