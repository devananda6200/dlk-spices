import { HttpError } from '../http.ts'

type CustomerClient = {
  auth: { getUser(token: string): Promise<{ data: { user: { id: string; is_anonymous?: boolean } | null }; error: unknown }> }
}
export async function authorizeCustomer<T extends CustomerClient>(request: Request, makeClient: (token: string) => T) {
  const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') ?? '')
  if (!match || match[1].length > 8192) throw new HttpError(401, 'Sign in before checking out.')
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw new HttpError(403, 'Cross-site requests are not allowed.')
  const client = makeClient(match[1])
  const { data, error } = await client.auth.getUser(match[1])
  if (error || !data.user || data.user.is_anonymous) throw new HttpError(401, 'Sign in with Google or email to continue.')
  return data.user
}
