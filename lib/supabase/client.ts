const SUPABASE_URL = process.env.SUPABASE_URL as string
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY) as string

export function isSupabaseEnabled() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

export function getSupabase() {
  if (!isSupabaseEnabled()) return null
  try {
    // Avoid static import so Next/Turbopack doesn't require the package unless enabled.
    // eslint-disable-next-line no-eval
    const req = eval('require') as any
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { createClient } = req('@supabase/supabase-js') as any
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
      global: { fetch: (input: any, init?: any) => fetch(input as any, init as any) },
    })
  } catch {
    // Package not installed; fall back to dataset.
    return null
  }
}
