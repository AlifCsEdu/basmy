const DEG_TO_RAD = Math.PI / 180
const EARTH_RADIUS_METERS = 6371000

export function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const dLat = (lat2 - lat1) * DEG_TO_RAD
  const dLon = (lon2 - lon1) * DEG_TO_RAD
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_METERS * c
}

export function sortByDistance<T>(
  origin: { lat: number; lon: number },
  items: T[],
  accessor: (item: T) => { lat: number; lon: number }
) {
  if (items.length <= 1) return items
  return [...items].sort((a, b) => {
    const aPoint = accessor(a)
    const bPoint = accessor(b)
    const aDist = haversineDistance(origin.lat, origin.lon, aPoint.lat, aPoint.lon)
    const bDist = haversineDistance(origin.lat, origin.lon, bPoint.lat, bPoint.lon)
    return aDist - bDist
  })
}
