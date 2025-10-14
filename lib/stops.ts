import { haversineDistance } from '@/lib/utils/geo'
import { decimalToNumber } from '@/lib/utils/format'
import type { StopRecord } from '@/lib/serializers'

type LatLng = { lat: number; lon: number }

export function findNearbyStops(stops: StopRecord[], origin: LatLng, maxCount = 5, maxDistanceMeters = 1000) {
  const scored = stops
    .map((stop) => {
      const lat = decimalToNumber(stop.latitude)
      const lon = decimalToNumber(stop.longitude)
      if (lat === null || lon === null) return null
      const distance = haversineDistance(origin.lat, origin.lon, lat, lon)
      return { stop, distance }
    })
    .filter((entry): entry is { stop: StopRecord; distance: number } => entry !== null)
    .filter((entry) => entry.distance <= maxDistanceMeters)

  scored.sort((a, b) => a.distance - b.distance)

  return scored.slice(0, maxCount).map((entry) => ({
    stop: entry.stop,
    distance: entry.distance,
  }))
}
