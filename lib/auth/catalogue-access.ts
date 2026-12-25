import { HttpError } from '../http.ts'

type AdminClient = {
  auth: { getUser(token: string): Promise<{ data: { user: { id: string } | null }; error: unknown }> }
  rpc(name: 'is_catalogue_admin'): PromiseLike<{ data: unknown; error: unknown }>
}

/** Pure authorization boundary, shared by every admin catalogue endpoint. */
export async function authorizeCatalogueAdmin<T extends AdminClient>(request: Request, makeClient: (token: string) => T): Promise<T> {
  // Bearer tokens only: ambient cookies and cross-site forms cannot authenticate this API.
  const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') ?? '')
  if (!match || match[1].length > 8192) throw new HttpError(401, 'Sign in to continue.')
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw new HttpError(403, 'Cross-site requests are not allowed.')
  const client = makeClient(match[1])
  const { data, error } = await client.auth.getUser(match[1])
  if (error || !data.user) throw new HttpError(401, 'Your session has expired. Sign in again.')
  const role = await client.rpc('is_catalogue_admin')
  if (role.error) throw new HttpError(503, 'Admin access is unavailable. Check the database migrations.')
  if (role.data !== true) throw new HttpError(403, 'This account does not have catalogue admin access.')
  return client
}
