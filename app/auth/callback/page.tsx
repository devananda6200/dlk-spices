import type { Metadata } from 'next'
import { AuthCallback } from '@/components/auth/auth-callback'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Completing sign-in | DLK Spices',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function AuthCallbackPage() {
  return <AuthCallback />
}
