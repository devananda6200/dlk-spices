import { ValidationError } from './validation.ts'

/** Parse decimal input without multiplying floating-point rupees. Blank means unconfigured. */
export function rupeesToPaise(value: string): number | null {
  const input = value.trim()
  if (!input) return null
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(input)) throw new ValidationError('Enter prices with at most two decimal places.')
  const [whole, fraction = ''] = input.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
