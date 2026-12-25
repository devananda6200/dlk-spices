import { ValidationError } from './catalogue/validation.ts'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
}

export function apiError(error: unknown) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status)
  if (error instanceof ValidationError) return json({ error: error.message }, 400)
  console.error('API request failed', error instanceof Error ? error.name : 'Unknown error')
  return json({ error: 'The request could not be completed. Please try again.' }, 503)
}

export async function readJson(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') throw new HttpError(415, 'Send application/json.')
  const bytes = await readBoundedBody(request, 65536)
  try { return JSON.parse(new TextDecoder().decode(bytes)) as unknown }
  catch { throw new HttpError(400, 'Invalid JSON.') }
}

export async function readBoundedBody(request: Request, limit: number, timeoutMs = 15000) {
  const declaredLength = request.headers.get('content-length')
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > limit) throw new HttpError(413, 'Request is too large.')
  const reader = request.body?.getReader()
  if (!reader) throw new HttpError(400, 'Request body is required.')
  const cancel = () => { void reader.cancel().catch(() => {}) }
  let stop: () => void = () => {}
  let interruption: HttpError | null = null
  const interrupted = new Promise<never>((_resolve, reject) => {
    stop = () => {
      interruption = new HttpError(408, 'Request body timed out or was interrupted. Please try again.')
      reject(interruption)
      cancel()
    }
  })
  const timer = setTimeout(stop, timeoutMs)
  request.signal.addEventListener('abort', stop, { once: true })
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    if (request.signal.aborted) throw new HttpError(408, 'Request was interrupted.')
    while (true) {
      const { done, value } = await Promise.race([reader.read(), interrupted])
      if (interruption) throw interruption
      if (done) break
      size += value.byteLength
      if (size > limit) { cancel(); throw new HttpError(413, 'Request is too large.') }
      chunks.push(value)
    }
  } finally {
    clearTimeout(timer)
    request.signal.removeEventListener('abort', stop)
    if (request.signal.aborted) cancel()
    reader.releaseLock()
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return bytes
}
