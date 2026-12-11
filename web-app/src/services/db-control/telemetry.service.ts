import 'server-only'
import { createUntypedAdminClient } from '@/lib/supabase/admin'
import type {
  AuthLockoutRow,
  DbActiveLockEntry,
  DbTelemetryDashboardData,
  DbTelemetrySnapshot,
} from './types'

interface RawWorkerAttempt {
  phone: string
  failed_count: number
  locked_until: string | null
  updated_at: string
}

interface RawOperatorAttempt {
  operator_key: string
  failed_count: number
  locked_until: string | null
  updated_at: string
}

/**
 * Phase 1 Read-Only PostgreSQL Telemetry, Active Locks, Migrations, and Auth Lockout diagnostics.
 */
export async function getDbTelemetryDashboard(): Promise<DbTelemetryDashboardData> {
  const supabase = createUntypedAdminClient()

  const pingStart = Date.now()
  const [telemetryRes, locksRes, workerLockRes, operatorLockRes] = await Promise.all([
    supabase.rpc('admin_get_db_telemetry'),
    supabase.rpc('admin_get_active_locks'),
    supabase
      .from('auth_login_attempts')
      .select('phone, failed_count, locked_until, updated_at')
      .order('updated_at', { ascending: false })
      .limit(30),
    supabase
      .from('operator_login_attempts')
      .select('operator_key, failed_count, locked_until, updated_at')
      .order('updated_at', { ascending: false })
      .limit(30),
  ])
  const dbLatencyMs = Date.now() - pingStart

  const nowMs = Date.now()
  const lockouts: AuthLockoutRow[] = []

  if (!workerLockRes.error && Array.isArray(workerLockRes.data)) {
    for (const row of workerLockRes.data as RawWorkerAttempt[]) {
      lockouts.push({
        source: 'MOBILE_WORKER',
        identifier: row.phone,
        failed_count: row.failed_count,
        locked_until: row.locked_until,
        updated_at: row.updated_at,
        is_currently_locked: Boolean(row.locked_until && new Date(row.locked_until).getTime() > nowMs),
      })
    }
  }

  if (!operatorLockRes.error && Array.isArray(operatorLockRes.data)) {
    for (const row of operatorLockRes.data as RawOperatorAttempt[]) {
      lockouts.push({
        source: 'WMS_G_OPERATOR',
        identifier: row.operator_key,
        failed_count: row.failed_count,
        locked_until: row.locked_until,
        updated_at: row.updated_at,
        is_currently_locked: Boolean(row.locked_until && new Date(row.locked_until).getTime() > nowMs),
      })
    }
  }

  lockouts.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())

  const rawLocksObj =
    !locksRes.error && locksRes.data && typeof locksRes.data === 'object'
      ? (locksRes.data as { locks_and_long_queries?: DbActiveLockEntry[] })
      : null

  const telemetrySnapshot = (!telemetryRes.error && telemetryRes.data
    ? telemetryRes.data
    : null) as DbTelemetrySnapshot | null

  const hasStrictRlsCutover = Boolean(
    telemetrySnapshot?.recent_migrations?.some(
      (m) =>
        m.version === '20261211000500' ||
        m.version === '20261211000200' ||
        (m.name && m.name.includes('strict_rls_anon_lockdown'))
    )
  )

  return {
    capturedAt: new Date().toISOString(),
    dbLatencyMs,
    telemetry: telemetrySnapshot,
    activeLocks: Array.isArray(rawLocksObj?.locks_and_long_queries)
      ? rawLocksObj.locks_and_long_queries
      : [],
    lockouts,
    pendingCutoverMigration: hasStrictRlsCutover
      ? null
      : {
          filename: 'supabase/migrations/20261211000500_phase0_strict_rls_anon_lockdown.sql',
          reason: 'WMS-G (CJ-Inv) Vercel 재배포 완료 직후 strict anon RLS 컷오버 대기',
        },
  }
}
