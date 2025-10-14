import { redirect } from 'next/navigation'
import { getAdminTokenFromCookies, clearAdminTokenCookie } from '@/lib/auth/cookies'
import { verifyAdminToken } from '@/lib/auth/jwt'

export type AdminSession = {
  token: string
  payload: Awaited<ReturnType<typeof verifyAdminToken>>
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = await getAdminTokenFromCookies()
  if (!token) return null

  try {
    const payload = await verifyAdminToken(token)
    return { token, payload }
  } catch (error) {
    console.warn('Failed to verify admin token', error)
    await clearAdminTokenCookie()
    return null
  }
}

export async function requireAdminSession(): Promise<NonNullable<Awaited<ReturnType<typeof getAdminSession>>>> {
  const session = await getAdminSession()
  if (!session) {
    redirect('/admin/login')
  }
  return session
}

export async function assertAdminSession() {
  const session = await getAdminSession()
  if (!session) {
    throw new Error('Admin session required')
  }
  return session
}
