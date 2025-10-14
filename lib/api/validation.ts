import { z } from 'zod'

export const citySlugSchema = z.string().min(1)
export const routeCodeSchema = z.string().min(1)
export const stopIdSchema = z.coerce.number().int().positive()

export const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

export const journeyPlannerRequestSchema = z.object({
  originStopId: z.number().int().positive(),
  destinationStopId: z.number().int().positive(),
})

export const adminCityCreateSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  active: z.boolean().optional(),
})

export const adminCityUpdateSchema = adminCityCreateSchema.partial().extend({
  id: z.number().int().positive(),
})

export const adminRouteCreateSchema = z.object({
  cityId: z.number().int().positive(),
  code: z.string().min(1),
  name: z.string().min(1),
  directionId: z.number().int(),
  directionName: z.string().min(1),
  originStop: z.string().min(1),
  destinationStop: z.string().min(1),
  stopCount: z.number().int().min(0),
  distanceMeters: z.number().int().positive().optional(),
  geometry: z.any().optional(),
  color: z.string().optional(),
  active: z.boolean().optional(),
})

export const adminRouteUpdateSchema = adminRouteCreateSchema.partial().extend({
  id: z.union([z.number().int().positive(), z.string().min(1)]),
})

export const adminStopCreateSchema = z.object({
  id: z.number().int().positive().optional(),
  cityId: z.number().int().positive(),
  code: z.string().optional(),
  name: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  location: z.string().optional(),
  servingRoutes: z.array(z.string()).optional().default([]),
  facilities: z.array(z.string()).optional().default([]),
  active: z.boolean().optional(),
})

export const adminStopUpdateSchema = adminStopCreateSchema.partial().extend({
  id: z.number().int().positive(),
})

export const adminScheduleCreateSchema = z.object({
  cityId: z.number().int().positive(),
  routeCode: z.string().min(1),
  routeName: z.string().min(1),
  dayDescription: z.string().min(1),
  pairedType: z.string().optional(),
  directionName: z.string().min(1),
  departureTime: z.string().min(1),
  allTimes: z.string().optional(),
  scheduleImage: z.string().optional(),
  active: z.boolean().optional(),
})

export const adminScheduleUpdateSchema = adminScheduleCreateSchema.partial().extend({
  id: z.number().int().positive(),
})
