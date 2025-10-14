import { cookies } from 'next/headers'
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_MAX_AGE_DAYS } from '@/lib/constants'

const isProd = process.env.NODE_ENV === 'production'

export async function getAdminTokenFromCookies() {
  const cookieStore = await cookies()
  return cookieStore.get(ADMIN_COOKIE_NAME)?.value ?? null
}

export async function setAdminTokenCookie(token: string, maxAgeSeconds = ADMIN_SESSION_MAX_AGE_DAYS * 24 * 60 * 60) {
  const cookieStore = await cookies()
  cookieStore.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: isProd,
    path: '/admin',
    sameSite: 'strict',
    maxAge: maxAgeSeconds,
  })
}

export async function clearAdminTokenCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(ADMIN_COOKIE_NAME)
}
