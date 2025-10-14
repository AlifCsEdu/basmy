import { errorJson, successJson } from '@/lib/api/response'
import { journeyPlannerRequestSchema } from '@/lib/api/validation'
import { planJourneyFromDataset } from '@/lib/data/city-data'
import { isSupabaseEnabled } from '@/lib/supabase/client'
import { supaPlanJourney } from '@/lib/data/supabase-data'
import { fetchCities } from '@/lib/data/fetchers'
import type { NextRequest } from 'next/server'

const debugLog = (...args: any[]) => {
  if (process.env.DEBUG_JOURNEY === '1') {
    console.log(...args)
  }
}

interface Params {
  city: string
}

export async function POST(request: NextRequest, context: { params: Promise<Params> }) {
  const { city } = await context.params
  const { data: cities } = await fetchCities()
  const found = cities.find((c) => c.slug === city)
  if (!found) return errorJson('City not found', 404)

  // Debug: read and log raw body & content-type to diagnose missing body in production
  const contentType = request.headers.get('content-type') ?? ''
  debugLog(`[journey-planner] request content-type: ${contentType}`)
  let body: any = null
  try {
    const text = await request.text()
    debugLog('[journey-planner] raw request body:', text)
    if (text) {
      try {
        body = JSON.parse(text)
      } catch (e) {
        debugLog('[journey-planner] failed to parse body as JSON, leaving as null', e)
        body = null
      }
    }
  } catch (err) {
    debugLog('[journey-planner] reading request body failed', err)
    body = null
  }

  // Attempt validation, but if the incoming shape doesn't match the strict schema,
  // try to normalize common alternative payload shapes (origin/destination, originStop, nested id)
  let parsed = journeyPlannerRequestSchema.safeParse(body)
  if (!parsed.success) {
    const normalizedBody = {
      originStopId:
        body?.originStopId ??
        (typeof body?.origin === 'number' ? body.origin : undefined) ??
        (body?.origin?.id ?? body?.originStop),
      destinationStopId:
        body?.destinationStopId ??
        (typeof body?.destination === 'number' ? body.destination : undefined) ??
        (body?.destination?.id ?? body?.destinationStop),
    }

    if (
      typeof normalizedBody.originStopId === 'number' &&
      typeof normalizedBody.destinationStopId === 'number'
    ) {
      parsed = journeyPlannerRequestSchema.safeParse(normalizedBody)
      if (parsed.success) {
        debugLog('[journey-planner] normalized request body', normalizedBody)
      }
    }
  }

  if (!parsed.success) {
    return errorJson('Invalid request body', 400, parsed.error.flatten())
  }

  const { originStopId, destinationStopId } = parsed.data
  if (originStopId === destinationStopId) {
    return errorJson('Origin and destination must differ', 400)
  }

  let journey = null

  if (isSupabaseEnabled()) {
    try {
      const supaJourney = await supaPlanJourney(city, originStopId, destinationStopId)
      if (supaJourney.direct.length || supaJourney.transfer.length) {
        journey = supaJourney
      } else {
        debugLog(
          `[journey-planner] No Supabase results for ${city} (${originStopId}→${destinationStopId}); falling back to dataset`
        )
      }
    } catch (error) {
      debugLog(
        `[journey-planner] Supabase journey planning failed for ${city} (${originStopId}→${destinationStopId}); falling back to dataset`,
        error
      )
    }
  }

  if (!journey) {
    journey = await planJourneyFromDataset(city, originStopId, destinationStopId)
  }

  return successJson({
    city: { id: found.id, slug: found.slug, name: found.name },
    request: parsed.data,
    journey,
  })
}
