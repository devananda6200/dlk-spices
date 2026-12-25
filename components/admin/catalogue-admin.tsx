'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import type { CategoryRow, ProductRow } from '@/lib/catalogue/adapter'
import { PRODUCT_TAGS, type ProductInput } from '@/lib/catalogue/validation'
import { inputFromProduct, suggestProductDetails, slugFromName, findProductTemplate } from '@/lib/catalogue/templates'
import { ProductPhotos } from '@/components/admin/product-photos'
import { rupeesToPaise } from '@/lib/catalogue/money'

type Data = { products: ProductRow[]; categories: CategoryRow[] }
type VariantDraft = { id?: string; weight: string; packaging: string; mrp: string; price: string; stock: string; active: boolean }
const inputStyle = 'mt-2 min-h-11 w-full rounded-md border border-input bg-secondary px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-gold'

async function adminRequest(init?: RequestInit, action = '') {
  // getSession is used only to transport the token. Authorization is checked on the server.
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session) throw new Error('Sign in with an authorized admin account to continue.')
  const response = await fetch(`/api/admin/catalogue${action}`, {
    ...init, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` },
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error ?? 'The request failed.')
  return result
}

function Field({ label, name, value, onChange, multiline = false, required = false, maxLength = 500 }: {
  label: string; name: string; value: string; onChange: (value: string) => void; multiline?: boolean; required?: boolean; maxLength?: number
}) {
  return <label className="block text-sm">{label}{required && <span className="text-gold"> *</span>}{multiline
    ? <textarea name={name} value={value} onChange={(event) => onChange(event.target.value)} rows={3} maxLength={maxLength} required={required} className={inputStyle} />
    : <input name={name} value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} required={required} className={inputStyle} />}</label>
}

type TextKey = { [K in keyof ProductInput]: ProductInput[K] extends string ? K : never }[keyof ProductInput]
const splitLines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean)

function emptyProduct(): ProductInput {
  return { slug: '', category_id: '', name_en: '', name_ml: '', description_en: '', description_ml: '', short_description_en: '', short_description_ml: '',
    spice_type: '', search_terms: [], images: [], tags: [], ingredients: '', usage: [], storage: '', packaging: '', origin: '', is_active: false, variants: [] }
}

function ProductEditor({ product, categories, onSaved, onDirty, onBusyChange, externalBusy }: {
  product?: ProductRow; categories: CategoryRow[]; onSaved: (id: string) => Promise<void>; onDirty: (dirty: boolean) => void; onBusyChange: (busy: boolean) => void; externalBusy: boolean
}) {
  const [initial] = useState(() => suggestProductDetails(product ? inputFromProduct(product) : emptyProduct(), categories))
  const [draft, setDraft] = useState(initial.product)
  const [slugEdited, setSlugEdited] = useState(!!product?.slug)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [suggestionNotice, setSuggestionNotice] = useState(initial.changed.length ? 'Suggested photos and draft details have been prefilled. Review them and save to update the storefront.' : '')
  const [searchTerms, setSearchTerms] = useState(initial.product.search_terms.join('\n'))
  const [usageText, setUsageText] = useState(initial.product.usage.join('\n'))
  const [variants, setVariants] = useState<VariantDraft[]>(() => initial.product.variants.map((v) => ({
    id: v.id, weight: v.weight_label, packaging: v.packaging_label, mrp: v.mrp_paise === null ? '' : (v.mrp_paise / 100).toFixed(2),
    price: v.selling_price_paise === null ? '' : (v.selling_price_paise / 100).toFixed(2), stock: String(v.quantity_on_hand), active: v.is_active,
  })))
  const busy = saving || uploading || externalBusy
  useEffect(() => { onBusyChange(busy); return () => onBusyChange(false) }, [busy, onBusyChange])

  const update = <K extends keyof ProductInput,>(key: K, value: ProductInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value })); onDirty(true)
  }
  const textField = (key: TextKey, label: string, options: { multiline?: boolean; maxLength?: number } = {}) =>
    <Field name={key} label={label} value={draft[key]} onChange={(value) => update(key, value)} {...options} />
  const updateVariant = (index: number, values: Partial<VariantDraft>) => {
    setVariants((items) => items.map((item, i) => i === index ? { ...item, ...values } : item)); onDirty(true)
  }
  const addVariant = (weight = '') => {
    setVariants((items) => [...items, { weight, packaging: '', mrp: '', price: '', stock: '0', active: false }]); onDirty(true)
  }
  const priced = variants.some((v) => v.active && Number(v.price) > 0 && Number(v.mrp) >= Number(v.price) && Number(v.stock) > 0)

  return <form className="space-y-6 rounded-xl border border-border bg-card p-5 sm:p-8" onChange={() => onDirty(true)} onSubmit={async (event) => {
    event.preventDefault()
    if (busy) return
    setError(''); setSaving(true)
    try {
      const result = await adminRequest({ method: 'POST', body: JSON.stringify({
        id: product?.id ?? null, updatedAt: product?.updated_at ?? null,
        product: { ...draft, search_terms: splitLines(searchTerms), usage: splitLines(usageText),
          variants: variants.map((v) => ({ ...(v.id ? { id: v.id } : {}), weight_label: v.weight, packaging_label: v.packaging,
            mrp_paise: rupeesToPaise(v.mrp), selling_price_paise: rupeesToPaise(v.price), quantity_on_hand: v.stock.trim() ? Number(v.stock) : 0, is_active: v.active })),
        },
      }) })
      await onSaved(result.id)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save product.') }
    finally { setSaving(false) }
  }}>
    <div><h2 className="font-serif text-3xl">{product ? 'Edit product' : 'New product'}</h2><p className="mt-2 text-sm text-muted-foreground">Start with the basics, a photo and your prices. Everything else is optional.</p></div>
    {suggestionNotice && <p role="status" className="rounded-lg border border-gold/30 bg-gold/5 p-4 text-sm">{suggestionNotice}</p>}
    <fieldset disabled={busy} className="space-y-6 disabled:opacity-60">
      <legend className="sr-only">Product essentials</legend>
      <div className="space-y-5">
        <Field label="Product name" name="name_en" value={draft.name_en} maxLength={200} required onChange={(value) => {
          setDraft((current) => ({ ...current, name_en: value, slug: slugEdited ? current.slug : slugFromName(value) })); onDirty(true)
        }} />
        {findProductTemplate(draft) && <Button type="button" variant="outline" className="h-11 px-4" onClick={() => {
          const suggestion = suggestProductDetails({ ...draft, search_terms: splitLines(searchTerms) }, categories)
          setDraft(suggestion.product); setSearchTerms(suggestion.product.search_terms.join('\n'))
          setSuggestionNotice(suggestion.changed.length ? `Filled ${suggestion.changed.length} missing details. Review and save when ready.` : 'There are no missing details to fill. Your current values were preserved.')
          if (suggestion.changed.length) onDirty(true)
        }}>Fill missing details for this spice</Button>}
        <Field label="Malayalam name" name="name_ml" value={draft.name_ml} maxLength={200} required onChange={(value) => update('name_ml', value)} />
        <label className="block text-sm">Category <span className="text-gold">*</span><select name="category_id" className={inputStyle} value={draft.category_id} required onChange={(event) => update('category_id', event.target.value)}>
          <option value="" disabled>Choose a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name_en}</option>)}
        </select></label>
      </div>
      <ProductPhotos images={draft.images} onChange={(images) => update('images', images)} onUploadingChange={setUploading} disabled={saving} />
      <section aria-labelledby="variants" className="space-y-4 rounded-xl border border-border p-5">
        <h3 id="variants" className="font-serif text-2xl">Pack sizes and pricing</h3>
        <p className="text-sm text-muted-foreground">Add the sizes you actually sell, enter prices and stock, then activate each variant. Prices and stock are never autofilled.</p>
        <div className="flex flex-wrap gap-2">
          {['100g', '250g', '500g'].map((weight) => <Button type="button" key={weight} variant="outline" className="h-11" disabled={variants.length >= 20 || variants.some((v) => v.weight.toLowerCase() === weight)} onClick={() => addVariant(weight)}>+ {weight}</Button>)}
          <Button type="button" variant="outline" className="h-11" disabled={variants.length >= 20} onClick={() => addVariant()}>+ Custom size</Button>
        </div>
        {!variants.length && <p className="rounded-lg bg-secondary p-3 text-sm text-muted-foreground">No pack sizes yet. Publishing makes the product visible; an active price and stock are needed to enable Add to Cart.</p>}
        {variants.map((v, i) => <fieldset key={v.id ?? `new-${i}`} className="space-y-4 rounded-lg border border-border p-4">
          <legend className="px-2 text-sm">{v.weight || `New pack size ${i + 1}`}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">Weight<input className={inputStyle} maxLength={30} required value={v.weight} onChange={(event) => updateVariant(i, { weight: event.target.value })} /></label>
            <label className="text-sm">Available stock<input className={inputStyle} type="number" min="0" max="1000000" step="1" required value={v.stock} onChange={(event) => updateVariant(i, { stock: event.target.value })} /></label>
            <label className="text-sm">MRP (₹)<input className={inputStyle} type="number" min="0" max="1000000" step="0.01" value={v.mrp} onChange={(event) => updateVariant(i, { mrp: event.target.value })} /></label>
            <label className="text-sm">Selling price (₹)<input className={inputStyle} type="number" min="0" max="1000000" step="0.01" value={v.price} onChange={(event) => updateVariant(i, { price: event.target.value })} /></label>
          </div>
          <details><summary className="min-h-11 cursor-pointer py-3 text-sm text-muted-foreground">Packaging label (optional)</summary><label className="block text-sm">Packaging<input className={inputStyle} value={v.packaging} maxLength={200} onChange={(event) => updateVariant(i, { packaging: event.target.value })} /></label></details>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={v.active} onChange={(event) => updateVariant(i, { active: event.target.checked })} />Activate this pack size</label>
            {!v.id && <Button type="button" variant="ghost" className="h-11" onClick={() => { setVariants((items) => items.filter((_, index) => i !== index)); onDirty(true) }}>Remove size</Button>}
          </div>
        </fieldset>)}
      </section>
      <details className="rounded-xl border border-border">
        <summary className="min-h-11 cursor-pointer px-5 py-4 font-medium">Descriptions and search <span className="text-sm font-normal text-muted-foreground">· optional</span></summary>
        <div className="space-y-5 border-t border-border p-5">
          {textField('short_description_en', 'Short description', { multiline: true })}
          {textField('description_en', 'Description', { multiline: true, maxLength: 10000 })}
          {textField('short_description_ml', 'Malayalam short description', { multiline: true })}
          {textField('description_ml', 'Malayalam description', { multiline: true, maxLength: 10000 })}
          <Field label="Search aliases (one per line)" name="search_terms" value={searchTerms} onChange={setSearchTerms} multiline maxLength={3000} />
          <Field label="Product URL slug (generated automatically)" name="slug" value={draft.slug} maxLength={100} onChange={(value) => { setSlugEdited(true); update('slug', value) }} />
          {textField('spice_type', 'Spice type', { maxLength: 100 })}
          <fieldset><legend className="text-sm">Product collections</legend><div className="mt-2 flex flex-wrap gap-4">{PRODUCT_TAGS.map((tag) => <label key={tag} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={draft.tags.includes(tag)} onChange={(event) => update('tags', event.target.checked ? [...draft.tags, tag] : draft.tags.filter((value) => value !== tag))} />{tag}</label>)}</div></fieldset>
        </div>
      </details>
      <details className="rounded-xl border border-border">
        <summary className="min-h-11 cursor-pointer px-5 py-4 font-medium">Ingredients, care and origin <span className="text-sm font-normal text-muted-foreground">· optional</span></summary>
        <div className="space-y-5 border-t border-border p-5">
          {textField('ingredients', 'Ingredients', { multiline: true, maxLength: 2000 })}
          <Field label="Usage instructions (one per line)" name="usage" value={usageText} onChange={setUsageText} multiline maxLength={10000} />
          {textField('storage', 'Storage instructions', { multiline: true, maxLength: 2000 })}
          {textField('packaging', 'Packaging', { multiline: true })}
          {textField('origin', 'Verified origin', { maxLength: 200 })}
          <p className="text-xs text-muted-foreground">Enter only confirmed ingredients, packaging and sourcing details. These are never guessed by autofill.</p>
        </div>
      </details>
      <section className="space-y-4 border-t border-border pt-5">
        <div className="flex flex-wrap gap-3 text-xs"><span className={draft.images.length ? 'text-gold' : 'text-muted-foreground'}>{draft.images.length ? '✓ Photo added' : 'Photo missing'}</span><span className={priced ? 'text-gold' : 'text-muted-foreground'}>{priced ? '✓ Active price and stock' : 'Purchasing unavailable until price and stock are configured'}</span></div>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={draft.is_active} onChange={(event) => update('is_active', event.target.checked)} />Publish product in the storefront</label>
        {error && <p role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm">{error}</p>}
        <Button type="submit" className="h-12 px-8" disabled={busy || !categories.length}>{saving ? 'Saving…' : uploading ? 'Uploading photos…' : draft.is_active ? 'Save published product' : 'Save draft'}</Button>
      </section>
    </fieldset>
  </form>
}

export function CatalogueAdmin() {
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [editorBusy, setEditorBusy] = useState(false)
  const [autofilling, setAutofilling] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setData(await adminRequest() as Data) }
    catch (e) { setData(null); setError(e instanceof Error ? e.message : 'Could not load catalogue.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { setData(null); setError('You have signed out. Sign in to continue.') }
    })
    return () => subscription.subscription.unsubscribe()
  }, [])

  const selected = data?.products.find((p) => p.id === selectedId)
  const filtered = data?.products.filter((p) => `${p.name_en} ${p.name_ml} ${p.slug}`.toLowerCase().includes(query.toLowerCase())) ?? []

  return <main className="mx-auto max-w-7xl space-y-8 px-4 py-10">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
      <div><p className="text-xs uppercase tracking-widest text-gold">DLK Spices India</p><h1 className="mt-2 font-serif text-4xl">Catalogue management</h1></div>
      <nav aria-label="Admin navigation" className="flex flex-wrap items-center gap-4 text-sm">
        <Link href="/" className="py-3 text-gold underline">View storefront</Link>
        <Link href="/account?next=/admin" className="py-3 text-gold underline">Your account</Link>
        <Button variant="outline" className="h-11" disabled={loading || editorBusy || autofilling} onClick={() => { setNotice(''); void load() }}>Reload catalogue</Button>
      </nav>
    </header>
    {notice && <p role="status" className="rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm">{notice}</p>}
    {error && <section role="alert" className="space-y-3 rounded-xl border border-destructive/40 bg-card p-6">
      <p>{error}</p><Link href="/account?next=/admin" className="inline-block py-3 text-gold underline">Sign in</Link>
    </section>}
    {loading && <p role="status" className="py-12 text-muted-foreground">Loading catalogue…</p>}
    {data && !loading && <>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold/30 bg-gold/5 p-5">
        <div><h2 className="font-serif text-xl">Finish the existing catalogue faster</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Fill missing photos, draft descriptions and search aliases for known spices. Existing details, prices, stock and publishing settings are preserved.</p></div>
        <Button variant="outline" className="h-11 px-5" disabled={autofilling || editorBusy || dirty} onClick={async () => {
          setAutofilling(true); setError(''); setNotice('')
          try {
            const result = await adminRequest({ method: 'POST', body: '{}' }, '/autofill') as { updated: string[]; failed: { name: string; reason: string }[] }
            setNotice(`${result.updated.length} product(s) updated. ${result.failed.length ? `${result.failed.length} could not be saved: ${result.failed.map((item) => `${item.name}: ${item.reason}`).join(' ')}` : 'Review the draft copy and add your actual prices and stock.'}`)
            await load()
          } catch (e) { setError(e instanceof Error ? e.message : 'Autofill failed.') }
          finally { setAutofilling(false) }
        }}>{autofilling ? 'Filling missing details…' : 'Autofill missing details'}</Button>
        {dirty && <p className="w-full text-xs text-muted-foreground">Save your current edits before running catalogue autofill.</p>}
      </section>
      <div className="grid gap-4 sm:grid-cols-3">
        {[['Products', data.products.length], ['Published', data.products.filter((p) => p.is_active).length], ['Drafts', data.products.filter((p) => !p.is_active).length]].map(([label, count]) =>
          <div key={label} className="rounded-xl border border-border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl tabular-nums">{count}</p></div>)}
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-4 rounded-xl border border-border bg-card p-5">
          <Button className="h-11 w-full" disabled={editorBusy || autofilling} onClick={() => { setSelectedId(null); setDirty(false); setNotice('') }}>Add product</Button>
          <label className="block text-sm">Find a product<input className={inputStyle} value={query} onChange={(e) => setQuery(e.target.value)} type="search" /></label>
          <ul className="max-h-[650px] space-y-2 overflow-y-auto">
            {filtered.map((p) => <li key={p.id}><button type="button" aria-pressed={selectedId === p.id}
              className={`w-full rounded-lg border p-3 text-left text-sm focus-visible:ring-2 focus-visible:ring-gold ${selectedId === p.id ? 'border-gold bg-gold/10' : 'border-border hover:border-gold/50'}`}
              disabled={editorBusy || autofilling} onClick={() => { setSelectedId(p.id); setDirty(false); setNotice('') }}>
              <span className="block font-medium">{p.name_en}</span><span className="mt-1 block text-xs text-muted-foreground">{p.is_active ? 'Published' : 'Draft'}</span>
            </button></li>)}
          </ul>
          {!filtered.length && <p className="text-sm text-muted-foreground">No products found. Add a product to get started.</p>}
        </aside>
        <ProductEditor key={`${selected?.id ?? 'new'}:${selected?.updated_at ?? ''}`} product={selected} categories={data.categories} onDirty={setDirty} onBusyChange={setEditorBusy} externalBusy={autofilling}
          onSaved={async (id) => { setDirty(false); setSelectedId(id); setNotice('Product saved. Published changes are available when the storefront is refreshed.'); await load() }} />
      </div>
    </>}
  </main>
}
