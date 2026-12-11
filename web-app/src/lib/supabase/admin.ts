import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

function getRequiredAdminEnv(): { supabaseUrl: string; serviceRoleKey: string } {
  if (typeof window !== 'undefined') {
    throw new Error('createAdminClient() must only be called on the server.')
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Missing required server Supabase credentials (NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY). Refusing silent fallback to anon key.'
    )
  }

  return { supabaseUrl, serviceRoleKey }
}

/**
 * Typed fail-closed server-only Supabase admin client (service_role).
 */
export function createAdminClient(): SupabaseClient<Database> {
  const { supabaseUrl, serviceRoleKey } = getRequiredAdminEnv()

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

/**
 * Untyped fail-closed server-only Supabase admin client for tables/RPCs
 * not yet reflected in generated Database types (avoids `as any` casts).
 */
export function createUntypedAdminClient(): SupabaseClient {
  const { supabaseUrl, serviceRoleKey } = getRequiredAdminEnv()

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
