import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_COOKIE_NAME } from '@/lib/constants'
import { verifyAdminToken } from '@/lib/auth/jwt'

const ADMIN_LOGIN_PATH = '/admin/login'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (!pathname.startsWith('/admin')) {
    return NextResponse.next()
  }

  if (pathname === ADMIN_LOGIN_PATH) {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value
    if (!token) {
      return NextResponse.next()
    }

    try {
      await verifyAdminToken(token)
      return NextResponse.redirect(new URL('/admin', request.url))
    } catch (error) {
      console.warn('Invalid admin token, staying on login page', error)
      return NextResponse.next()
    }
  }

  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value
  if (!token) {
    return NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, request.url))
  }

  try {
    await verifyAdminToken(token)
    return NextResponse.next()
  } catch (error) {
    console.warn('Admin token verification failed in middleware', error)
    const response = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, request.url))
    response.cookies.delete(ADMIN_COOKIE_NAME)
    return response
  }
}

export const config = {
  matcher: ['/admin/:path*'],
}
