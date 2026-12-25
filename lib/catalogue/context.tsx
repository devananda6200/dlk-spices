'use client'

import { createContext, useContext } from 'react'
import type { Category, Product } from '@/lib/types'

type Catalogue = { products: Product[]; categories: Category[]; error: string | null }
const Context = createContext<Catalogue | null>(null)

export function CatalogueProvider({ children, ...value }: Catalogue & { children: React.ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useCatalogue() {
  const catalogue = useContext(Context)
  if (!catalogue) throw new Error('useCatalogue must be used within CatalogueProvider')
  return catalogue
}
