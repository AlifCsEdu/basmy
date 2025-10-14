import { getAdminSession } from '@/lib/auth/session'
import { errorJson } from '@/lib/api/response'

export type AdminGuardResult =
  | { ok: true; session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>> }
  | { ok: false; response: ReturnType<typeof errorJson> }

export async function requireAdminApi(): Promise<AdminGuardResult> {
  const session = await getAdminSession()
  if (!session) {
    return { ok: false, response: errorJson('Unauthorized', 401) }
  }
  return { ok: true, session }
}
