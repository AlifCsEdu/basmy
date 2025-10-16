const HASH_OFFSET = 900_000_000
const HASH_MOD = 100_000_000

function fallbackHash(value: string) {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

export function deriveNumericStopId(input: string | number | null | undefined): number {
  if (typeof input === 'number' && Number.isFinite(input) && input >= 0) {
    return input
  }
  if (input == null) {
    return HASH_OFFSET + 1
  }

  const stringValue = String(input).trim()
  if (!stringValue.length) {
    return HASH_OFFSET + 1
  }

  const digits = stringValue.replace(/\D+/g, '')
  if (digits.length) {
    const parsed = Number.parseInt(digits, 10)
    if (Number.isFinite(parsed)) {
      return parsed
    }
  }

  return HASH_OFFSET + (fallbackHash(stringValue) % HASH_MOD)
}

export function deriveStopKey(input: string | number | null | undefined) {
  const numeric = deriveNumericStopId(input)
  if (numeric) {
    return String(numeric)
  }
  const label = String(input ?? '').trim().toLowerCase() || 'unknown'
  return `stop-${label}`
}

export function cleanStopCode(input: string | null | undefined): string | null {
  if (!input) return null
  let value = String(input).trim()
  if (!value.length) return null

  if (value.includes(':')) {
    value = value.split(':').pop() ?? value
  }

  value = value.replace(/^gtfs[_:\-\s]*/i, '')
  value = value.replace(/^stop[_:\-\s]*/i, '')

  if (/^0+\d+$/.test(value)) {
    value = value.replace(/^0+/, '')
  }

  return value.trim().length ? value.trim() : null
}
