import { citySlugSchema, routeCodeSchema, stopIdSchema } from '@/lib/api/validation'
import { getCityBySlug } from '@/lib/db/city'
import { errorJson } from '@/lib/api/response'

type ResolveResult<T> = { ok: true; data: T } | { ok: false; response: ReturnType<typeof errorJson> }

export async function resolveCity(
  slug: string
): Promise<ResolveResult<NonNullable<Awaited<ReturnType<typeof getCityBySlug>>>>> {
  const parsed = citySlugSchema.safeParse(slug)
  if (!parsed.success) {
    return { ok: false, response: errorJson('Invalid city slug', 400, parsed.error.flatten()) }
  }

  const city = await getCityBySlug(parsed.data)
  if (!city || !city.active) {
    return { ok: false, response: errorJson('City not found', 404) }
  }

  return { ok: true, data: city }
}

export function validateRouteCode(routeCode: string): ResolveResult<string> {
  const parsed = routeCodeSchema.safeParse(routeCode)
  if (!parsed.success) {
    return { ok: false, response: errorJson('Invalid route code', 400, parsed.error.flatten()) }
  }
  return { ok: true, data: parsed.data }
}

export function validateStopId(stopId: string): ResolveResult<number> {
  const parsed = stopIdSchema.safeParse(stopId)
  if (!parsed.success) {
    return { ok: false, response: errorJson('Invalid stop id', 400, parsed.error.flatten()) }
  }
  return { ok: true, data: parsed.data }
}
