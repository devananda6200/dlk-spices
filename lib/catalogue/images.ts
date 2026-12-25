import { ValidationError } from './validation.ts'

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export function inspectProductImage(bytes: Uint8Array, declaredType: string) {
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw new ValidationError('Choose an image smaller than 4 MB.')
  let type: string | undefined
  let extension: string | undefined
  if (bytes.length >= 24 && [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n) &&
      String.fromCharCode(...bytes.slice(12, 16)) === 'IHDR') { type = 'image/png'; extension = 'png' }
  else if (bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) { type = 'image/jpeg'; extension = 'jpg' }
  else if (bytes.length >= 16 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') { type = 'image/webp'; extension = 'webp' }
  if (!type || declaredType !== type) throw new ValidationError('Choose a PNG, JPEG or WebP image. The file contents must match its image type.')
  return { type, extension: extension! }
}
