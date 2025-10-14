import { adminLoginSchema } from '@/lib/api/validation'
import { verifyPassword } from '@/lib/auth/password'
import { signAdminToken } from '@/lib/auth/jwt'
import { setAdminTokenCookie } from '@/lib/auth/cookies'
import { errorJson, successJson } from '@/lib/api/response'

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const parsed = adminLoginSchema.safeParse(body)

  if (!parsed.success) {
    return errorJson('Invalid credentials', 400, parsed.error.flatten())
  }

  const { email, password } = parsed.data
  const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@basmy.com'
  const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH ?? '$2a$10$9rjH0ZpAn5p0e7GJkGQy1uC5sXrj3s0S1zZkBpn4S6M8kG4WmZt8W' // hash for 'admin123'

  if (email !== ADMIN_EMAIL) {
    return errorJson('Invalid credentials', 401)
  }

  const passwordValid = await verifyPassword(password, ADMIN_PASSWORD_HASH)
  if (!passwordValid) {
    return errorJson('Invalid credentials', 401)
  }

  const { token, expiresInSeconds } = await signAdminToken({
    sub: '0',
    email: ADMIN_EMAIL,
    role: 'admin',
  })

  await setAdminTokenCookie(token, expiresInSeconds)

  return successJson({
    token,
    user: {
      id: 0,
      email: ADMIN_EMAIL,
      name: 'Administrator',
      role: 'admin',
    },
  })
}
