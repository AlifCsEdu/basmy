import { notFound } from 'next/navigation'
import StopPage, { generateMetadata as baseGenerateMetadata } from '@/app/stops/[stopId]/page'
import { getCityBySlug } from '@/lib/db/city'
import { getStopWithDetailsById } from '@/lib/db/stop'

export const generateMetadata = baseGenerateMetadata

export default async function CityStopPage({ params }: { params: Promise<{ slug: string; stopId: string }> }) {
  const { slug, stopId: stopIdParam } = await params

  const stopId = Number.parseInt(stopIdParam, 10)
  if (Number.isNaN(stopId)) {
    notFound()
  }

  const [city, stop] = await Promise.all([
    getCityBySlug(slug),
    getStopWithDetailsById(stopId),
  ])

  if (!city || !stop || stop.cityId !== city.id) {
    notFound()
  }

  return StopPage({ params: Promise.resolve({ stopId: stopIdParam }) })
}
