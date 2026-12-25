import { randomUUID } from 'node:crypto'
import { requireCatalogueAdmin } from '@/lib/server/admin'
import { apiError, json, readBoundedBody, HttpError } from '@/lib/server/http'
import { IMAGE_MIME_TYPES, MAX_IMAGE_BYTES, inspectProductImage } from '@/lib/catalogue/images'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const client = await requireCatalogueAdmin(request)
    const contentType = request.headers.get('content-type')?.split(';')[0].trim() ?? ''
    if (!(IMAGE_MIME_TYPES as readonly string[]).includes(contentType)) throw new HttpError(415, 'Upload a PNG, JPEG or WebP image.')
    const bytes = await readBoundedBody(request, MAX_IMAGE_BYTES, 60000)
    const image = inspectProductImage(bytes, contentType)
    // Generated immutable names prevent path traversal, filename injection and overwrites.
    const path = `products/${randomUUID()}.${image.extension}`
    const result = await client.storage.from('product-images').upload(path, bytes, {
      contentType: image.type, cacheControl: '31536000', upsert: false,
    })
    if (result.error) throw new HttpError(503, 'Image upload failed. Configure the public product-images bucket and apply the image-storage policies described in README.md. You can still choose an existing library photo.')
    return json({ url: client.storage.from('product-images').getPublicUrl(path).data.publicUrl }, 201)
  } catch (error) { return apiError(error) }
}
