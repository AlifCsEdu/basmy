import { SignJWT, jwtVerify } from 'jose'
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_MAX_AGE_DAYS } from '@/lib/constants'
import { requireEnv } from '@/lib/env'

const textEncoder = new TextEncoder()

const secretKey = () => textEncoder.encode(requireEnv('JWT_SECRET'))

export type AdminTokenPayload = {
  sub: string
  email: string
  role: string
}

export async function signAdminToken(payload: AdminTokenPayload) {
  const expiresInSeconds = ADMIN_SESSION_MAX_AGE_DAYS * 24 * 60 * 60
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setIssuer('bas.my')
    .setAudience(ADMIN_COOKIE_NAME)
    .setExpirationTime(`${expiresInSeconds}s`)
    .sign(secretKey())

  return { token, expiresInSeconds }
}

export async function verifyAdminToken(token: string) {
  const { payload } = await jwtVerify<AdminTokenPayload>(token, secretKey(), {
    issuer: 'bas.my',
    audience: ADMIN_COOKIE_NAME,
  })

  return payload
}
