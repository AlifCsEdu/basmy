import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/api/admin'
import { clearAdminTokenCookie } from '@/lib/auth/cookies'

export async function POST(request: Request) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  await clearAdminTokenCookie()
  return NextResponse.redirect(new URL('/admin/login', request.url))
}
