import { z } from 'zod'

const envSchema = z.object({
  DATABASE_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

const rawEnv = {
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET:
    process.env.JWT_SECRET ??
    (process.env.NODE_ENV === 'production' ? undefined : 'dev-basmy-admin-secret'),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
}

const parsed = envSchema.safeParse(rawEnv)

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors)
  throw new Error('Invalid environment configuration')
}

export const env = parsed.data

export function requireEnv<K extends keyof typeof env>(key: K): NonNullable<(typeof env)[K]> {
  const value = env[key]
  if (value === undefined || value === null || value === '') {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}
