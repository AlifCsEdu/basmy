import type { ScheduleRecord } from '@/lib/serializers'

const MINUTES_PER_DAY = 24 * 60
export const AVERAGE_MINUTES_PER_STOP = 4

function parseTimeString(time: string) {
  const [hourPart = '0', minutePart = '0'] = time.split(':')
  const hours = Number.parseInt(hourPart, 10)
  const minutes = Number.parseInt(minutePart, 10)
  return Number.isNaN(hours) || Number.isNaN(minutes) ? null : hours * 60 + minutes
}

function formatMinutesToTime(minutesTotal: number) {
  const normalized = ((minutesTotal % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const hours = Math.floor(normalized / 60)
  const minutes = normalized % 60
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
}

export function extractScheduleTimes(schedules: ScheduleRecord[]) {
  const times = new Set<string>()
  for (const schedule of schedules) {
    const baseTimes = schedule.allTimes
      ? schedule.allTimes.split(',').map((time) => time.trim()).filter(Boolean)
      : [schedule.departureTime]
    for (const time of baseTimes) {
      times.add(time)
    }
  }
  return Array.from(times)
}

export function computeUpcomingDepartures(
  schedules: ScheduleRecord[],
  stopSequence: number,
  now: Date,
  limit: number
) {
  const times = extractScheduleTimes(schedules)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const offsetMinutes = Math.max(0, (stopSequence - 1) * AVERAGE_MINUTES_PER_STOP)

  const upcoming = times
    .map((time) => {
      const baseMinutes = parseTimeString(time)
      if (baseMinutes === null) return null
      const arrivalMinutes = baseMinutes + offsetMinutes
      let diff = arrivalMinutes - nowMinutes
      if (diff < 0) diff += MINUTES_PER_DAY
      return {
        departureTime: formatMinutesToTime(arrivalMinutes),
        minutesUntil: diff,
        baseTime: time,
      }
    })
    .filter((entry): entry is { departureTime: string; minutesUntil: number; baseTime: string } => entry !== null)
    .sort((a, b) => a.minutesUntil - b.minutesUntil)

  return upcoming.slice(0, limit)
}
