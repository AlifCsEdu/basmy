import type { Decimal } from '@prisma/client/runtime/library'

export function decimalToNumber(value: Decimal | number | string | null | undefined, fallback?: number) {
  if (value === null || value === undefined) {
    if (fallback !== undefined) return fallback
    return null
  }
  if (typeof value === 'number') return value
  if (typeof value === 'string') return Number(value)
  return Number(value.toString())
}

export function ensureNumber(value: Decimal | number | string, fallback?: number) {
  const result = decimalToNumber(value, fallback)
  if (result === null || Number.isNaN(result)) {
    throw new Error('Invalid number conversion')
  }
  return result
}
