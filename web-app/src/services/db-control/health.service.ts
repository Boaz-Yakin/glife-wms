import 'server-only'
import { createUntypedAdminClient } from '@/lib/supabase/admin'

export interface PublicLivenessResult {
  ok: boolean
  responseTimeMs: number
}

export interface PlatformDbHealthReport {
  status: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY'
  service: string
  slaTarget: string
  version: string
  uptimeSeconds: number
  timestamp: string
  writeControlEnabled: boolean
  checks: {
    database: {
      status: 'UP' | 'DOWN'
      latencyMs: number
      error?: string
    }
    telemetry: Record<string, unknown> | null
    activeLocks: Record<string, unknown> | null
    securityLint: Record<string, unknown> | null
    system: {
      memory: {
        heapUsedMB: number
        heapTotalMB: number
        rssMB: number
      }
      nodeVersion: string
      platform: string
    }
  }
}

/**
 * Lightweight unauthenticated liveness check (never returns internal DB error details).
 */
export async function checkPublicLiveness(): Promise<PublicLivenessResult> {
  const startTime = Date.now()
  try {
    const supabase = createUntypedAdminClient()
    const { error } = await supabase.from('tenants').select('id').limit(1)
    return {
      ok: !error,
      responseTimeMs: Date.now() - startTime,
    }
  } catch {
    return {
      ok: false,
      responseTimeMs: Date.now() - startTime,
    }
  }
}

/**
 * Authenticated Platform Control Plane health, telemetry, lock, and security-lint diagnostic.
 */
export async function getPlatformDbHealth(): Promise<PlatformDbHealthReport> {
  const startTime = Date.now()
  let dbStatus: 'UP' | 'DOWN' = 'DOWN'
  let dbLatency = 0
  let dbError: string | undefined
  let telemetry: Record<string, unknown> | null = null
  let activeLocks: Record<string, unknown> | null = null
  let securityLint: Record<string, unknown> | null = null

  try {
    const supabase = createUntypedAdminClient()
    const pingStart = Date.now()
    const { error } = await supabase.from('tenants').select('id').limit(1)
    dbLatency = Date.now() - pingStart

    if (error) {
      dbStatus = 'DOWN'
      dbError = error.message
    } else {
      dbStatus = 'UP'

      // Call Phase 0 admin_* RPCs in parallel (gracefully null if migration not pushed yet)
      const [telRes, locksRes, lintRes] = await Promise.all([
        supabase.rpc('admin_get_db_telemetry'),
        supabase.rpc('admin_get_active_locks'),
        supabase.rpc('admin_run_security_lint'),
      ])

      if (!telRes.error && telRes.data && typeof telRes.data === 'object') {
        telemetry = telRes.data as Record<string, unknown>
      }
      if (!locksRes.error && locksRes.data && typeof locksRes.data === 'object') {
        activeLocks = locksRes.data as Record<string, unknown>
      }
      if (!lintRes.error && lintRes.data && typeof lintRes.data === 'object') {
        securityLint = lintRes.data as Record<string, unknown>
      }
    }
  } catch (err: unknown) {
    dbStatus = 'DOWN'
    dbError = err instanceof Error ? err.message : 'Database connection failure'
    dbLatency = Date.now() - startTime
  }

  const mem = process.memoryUsage()
  const toMB = (bytes: number) => Math.round((bytes / 1024 / 1024) * 100) / 100

  const isDegraded = dbLatency > 1500
  const isHealthy = dbStatus === 'UP' && !isDegraded

  return {
    status: isHealthy ? 'HEALTHY' : dbStatus === 'UP' ? 'DEGRADED' : 'UNHEALTHY',
    service: 'GLIFE-DB-Control-Plane',
    slaTarget: '99.90%',
    version: '0.1.4',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    writeControlEnabled: process.env.DB_CONTROL_WRITE_ENABLED === 'true',
    checks: {
      database: {
        status: dbStatus,
        latencyMs: dbLatency,
        ...(dbError ? { error: dbError } : {}),
      },
      telemetry,
      activeLocks,
      securityLint,
      system: {
        memory: {
          heapUsedMB: toMB(mem.heapUsed),
          heapTotalMB: toMB(mem.heapTotal),
          rssMB: toMB(mem.rss),
        },
        nodeVersion: process.version,
        platform: process.platform,
      },
    },
  }
}
