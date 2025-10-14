export interface City {
  id: number
  slug: string
  name: string
}

export interface StopOption {
  id: number
  name: string
  code?: string | null
  latitude?: number | null
  longitude?: number | null
  routes?: string[]
}

// Alias for compatibility
export type Stop = StopOption

export interface JourneyDirectPlan {
  id: string
  minutes: number
  route: {
    code: string
    directionName?: string | null
  }
  originStop: StopOption
  destinationStop: StopOption
  intermediateStops?: number
  stops?: { name: string; arrivalTime?: string }[]
}

// Alias for compatibility
export type DirectRoute = JourneyDirectPlan

export interface RouteSegment {
  route: {
    code: string
    directionName?: string | null
  }
  fromStop: StopOption
  toStop: StopOption
  minutes: number
  stops?: { name: string; arrivalTime?: string }[]
}

// Legacy alias
export type JourneyTransferSegment = RouteSegment

export interface JourneyTransferPlan {
  id: string
  totalMinutes: number
  transferStop: StopOption
  segments: RouteSegment[]
}

// Alias for compatibility
export type TransferRoute = JourneyTransferPlan