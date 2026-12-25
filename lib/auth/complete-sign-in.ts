type Auth = {
  exchangeCodeForSession(code: string): Promise<{
    data: { session: { access_token: string; user: { id: string } } | null }
    error: unknown
  }>
  getUser(token: string): Promise<{
    data: { user: { id: string } | null }
    error: unknown
  }>
}

/** Exchange through the SDK so Supabase verifies the browser's stored PKCE verifier. */
export async function completeSignIn(auth: Auth, code: string): Promise<void> {
  if (!code || code.length > 4096) throw new Error('Missing sign-in code')
  const { data, error } = await auth.exchangeCodeForSession(code)
  if (error || !data.session) throw new Error('Sign-in could not be completed')
  const verified = await auth.getUser(data.session.access_token)
  if (verified.error || !verified.data.user || verified.data.user.id !== data.session.user.id) {
    throw new Error('The sign-in session could not be verified')
  }
}
