'use client'

import { Analytics } from '@vercel/analytics/next'

export function SiteAnalytics() {
  return <Analytics beforeSend={event => {
    // Authentication callback URLs can contain single-use codes or provider errors.
    if (new URL(event.url).pathname.startsWith('/auth/')) return null
    return event
  }} />
}
