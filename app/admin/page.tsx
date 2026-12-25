import type { Metadata } from 'next'
import { CatalogueAdmin } from '@/components/admin/catalogue-admin'

export const metadata: Metadata = { title: 'Catalogue Admin', robots: { index: false, follow: false } }

// The shell contains no privileged data. Each API request independently checks session and membership.
export default function AdminPage() { return <CatalogueAdmin /> }
