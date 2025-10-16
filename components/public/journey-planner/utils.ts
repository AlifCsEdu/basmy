"use client"

import type { StopOption } from './types'

const EARTH_RADIUS_METERS = 6_371_000

export function haversineMeters(a?: StopOption, b?: StopOption): number | null {
  if (
    !a ||
    !b ||
    typeof a.latitude !== 'number' ||
    typeof a.longitude !== 'number' ||
    typeof b.latitude !== 'number' ||
    typeof b.longitude !== 'number'
  ) {
    return null
  }
  const toRadians = (value: number) => (value * Math.PI) / 180
  const lat1 = toRadians(a.latitude)
  const lat2 = toRadians(b.latitude)
  const deltaLat = toRadians(b.latitude - a.latitude)
  const deltaLon = toRadians(b.longitude - a.longitude)

  const sinLat = Math.sin(deltaLat / 2)
  const sinLon = Math.sin(deltaLon / 2)
  const aVal = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon
  const c = 2 * Math.atan2(Math.sqrt(aVal), Math.sqrt(1 - aVal))
  return EARTH_RADIUS_METERS * c
}

export function bearingBetween(a?: StopOption, b?: StopOption): number | null {
  if (
    !a ||
    !b ||
    typeof a.latitude !== 'number' ||
    typeof a.longitude !== 'number' ||
    typeof b.latitude !== 'number' ||
    typeof b.longitude !== 'number'
  ) {
    return null
  }
  const toRadians = (value: number) => (value * Math.PI) / 180
  const toDegrees = (value: number) => (value * 180) / Math.PI

  const lat1 = toRadians(a.latitude)
  const lat2 = toRadians(b.latitude)
  const deltaLon = toRadians(b.longitude - a.longitude)

  const y = Math.sin(deltaLon) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon)
  const bearing = toDegrees(Math.atan2(y, x))
  return (bearing + 360) % 360
}

const DIRECTIONS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const

export function directionLabel(bearing: number | null): string | null {
  if (bearing == null || Number.isNaN(bearing)) return null
  const index = Math.round(bearing / 45) % DIRECTIONS.length
  return DIRECTIONS[index]
}

export function formatDistance(distanceMeters: number | null | undefined): string | null {
  if (distanceMeters == null || Number.isNaN(distanceMeters)) return null
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`
  }
  return `${(distanceMeters / 1000).toFixed(distanceMeters >= 10000 ? 0 : 1)} km`
}

export function computeWalkingLeg(from: StopOption, to: StopOption) {
  const distanceMeters = haversineMeters(from, to)
  const minutes = distanceMeters == null ? 4 : Math.max(2, Math.round(distanceMeters / 80))
  const bearing = bearingBetween(from, to)
  const direction = directionLabel(bearing)
  const distanceText = formatDistance(distanceMeters)
  return { minutes, distanceMeters, direction, distanceText }
}

