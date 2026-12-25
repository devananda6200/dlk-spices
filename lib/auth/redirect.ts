const returnPathKey = 'dlk-auth-return-path'

/** Only permit navigation within this application, including after URL normalization. */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || value.length > 2048 || !value.startsWith('/')) return '/account'
  try {
    let decoded = value
    for (let i = 0; i < 3; i++) {
      if (decoded.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(decoded)) return '/account'
      const next = decodeURIComponent(decoded)
      if (next === decoded) break
      decoded = next
    }
    if (decoded.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(decoded)) return '/account'
    const url = new URL(value, 'https://app.invalid')
    const decodedUrl = new URL(decoded, 'https://app.invalid')
    if ([url, decodedUrl].some(candidate => candidate.origin !== 'https://app.invalid'
      || candidate.pathname.startsWith('//')
      || /^\/auth\/callback\/*$/i.test(candidate.pathname))) return '/account'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/account'
  }
}

export function authCallbackUrl(origin: string): string {
  return new URL('/auth/callback', origin).href
}

export function rememberReturnPath(storage: Pick<Storage, 'setItem'>, next: string | null): void {
  storage.setItem(returnPathKey, safeReturnPath(next))
}

export function consumeReturnPath(storage: Pick<Storage, 'getItem' | 'removeItem'>): string {
  const next = storage.getItem(returnPathKey)
  storage.removeItem(returnPathKey)
  return safeReturnPath(next)
}
