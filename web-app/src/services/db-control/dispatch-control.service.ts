import 'server-only'
import { createUntypedAdminClient } from '@/lib/supabase/admin'
import { isDbControlWriteEnabled } from './integrity.service'
import type {
  DbDispatchDashboardData,
  DispatchAuditRow,
  DispatchDriverRow,
  DispatchLoadRow,
  DispatchMasterReviewRow,
  DispatchTljSyncRunRow,
  DispatchVehicleRow,
} from './types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface RawLoadJoined {
  id: string
  load_code: string
  dispatch_date: string
  route: string
  details: string | null
  status: string
  conflict_overridden: boolean
  conflict_reason: string | null
  last_reply_at: string | null
  response_summary: string | null
  updated_at: string
  vehicle: { display_name?: string } | Array<{ display_name?: string }> | null
  driver: { display_name?: string } | Array<{ display_name?: string }> | null
  order: { order_no?: string } | Array<{ order_no?: string }> | null
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? (val[0] ?? null) : val
}

/**
 * Loads GLIFE-DISPATCH Shared Supabase governance dashboard.
 * External TLJ Source Sheet has ZERO write code paths anywhere in this repository.
 */
export async function getDbDispatchDashboard(): Promise<DbDispatchDashboardData> {
  const supabase = createUntypedAdminClient()

  const [reviewsRes, loadsRes, vehiclesRes, driversRes, syncRunsRes, auditRes] = await Promise.all([
    supabase
      .from('dispatch_master_reviews')
      .select('id, entity_type, candidate_name, source_ref, status, detected_at, reviewed_at, notes')
      .order('detected_at', { ascending: false })
      .limit(100),
    supabase
      .from('dispatch_loads')
      .select(`
        id, load_code, dispatch_date, route, details, status,
        conflict_overridden, conflict_reason, last_reply_at, response_summary, updated_at,
        vehicle:vehicle_id ( display_name ),
        driver:driver_id ( display_name ),
        order:order_id ( order_no )
      `)
      .order('dispatch_date', { ascending: false })
      .limit(100),
    supabase
      .from('dispatch_vehicles')
      .select('id, truck_code, display_name, source_origin, is_active, updated_at')
      .order('display_name', { ascending: true })
      .limit(200),
    supabase
      .from('dispatch_drivers')
      .select('id, driver_code, display_name, source_origin, is_active, updated_at')
      .order('display_name', { ascending: true })
      .limit(200),
    supabase
      .from('dispatch_tlj_sync_runs')
      .select('id, source_sheet_id, status, rows_scanned, new_candidates_added, error_message, started_at, finished_at')
      .order('started_at', { ascending: false })
      .limit(30),
    supabase
      .from('dispatch_audit_logs')
      .select('id, load_code, actor_email, action, detail, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  const reviews: DispatchMasterReviewRow[] =
    !reviewsRes.error && Array.isArray(reviewsRes.data)
      ? (reviewsRes.data as DispatchMasterReviewRow[])
      : []

  const loads: DispatchLoadRow[] =
    !loadsRes.error && Array.isArray(loadsRes.data)
      ? (loadsRes.data as RawLoadJoined[]).map((row) => ({
          id: row.id,
          load_code: row.load_code,
          dispatch_date: row.dispatch_date,
          route: row.route,
          details: row.details,
          status: row.status,
          conflict_overridden: row.conflict_overridden,
          conflict_reason: row.conflict_reason,
          last_reply_at: row.last_reply_at,
          response_summary: row.response_summary,
          updated_at: row.updated_at,
          vehicle_name: unwrapSingle(row.vehicle)?.display_name ?? null,
          driver_name: unwrapSingle(row.driver)?.display_name ?? null,
          order_no: unwrapSingle(row.order)?.order_no ?? null,
        }))
      : []

  const vehicles: DispatchVehicleRow[] =
    !vehiclesRes.error && Array.isArray(vehiclesRes.data)
      ? (vehiclesRes.data as DispatchVehicleRow[])
      : []

  const drivers: DispatchDriverRow[] =
    !driversRes.error && Array.isArray(driversRes.data)
      ? (driversRes.data as DispatchDriverRow[])
      : []

  const syncRuns: DispatchTljSyncRunRow[] =
    !syncRunsRes.error && Array.isArray(syncRunsRes.data)
      ? (syncRunsRes.data as DispatchTljSyncRunRow[])
      : []

  const auditLogs: DispatchAuditRow[] =
    !auditRes.error && Array.isArray(auditRes.data)
      ? (auditRes.data as DispatchAuditRow[])
      : []

  return {
    capturedAt: new Date().toISOString(),
    writeControlEnabled: isDbControlWriteEnabled(),
    summary: {
      activeVehicles: vehicles.filter((v) => v.is_active).length,
      activeDrivers: drivers.filter((d) => d.is_active).length,
      totalLoads: loads.length,
      pendingReviews: reviews.filter((r) => r.status === 'PENDING').length,
      reviewRequiredLoads: loads.filter((l) => l.status === 'REVIEW_REQUIRED' || l.status === 'CHANGE_REQUESTED').length,
    },
    reviews,
    loads,
    vehicles,
    drivers,
    syncRuns,
    auditLogs,
  }
}

/**
 * Approves or rejects a TLJ Master candidate inside Shared Supabase ONLY
 * via atomic `approve_dispatch_master_review()` RPC (`FOR UPDATE NOWAIT`).
 */
export async function processDispatchMasterReview(params: {
  reviewId: string
  decision: 'APPROVED' | 'REJECTED'
  actorId: string
  notes?: string
}): Promise<{
  ok: boolean
  code?: string
  masterId?: string | null
  generatedCode?: string | null
  error: string | null
}> {
  if (!isDbControlWriteEnabled()) {
    return {
      ok: false,
      code: 'WRITE_KILL_SWITCH_ACTIVE',
      error:
        '쓰기 Kill Switch가 활성화되어 있습니다. 서버 환경변수 DB_CONTROL_WRITE_ENABLED=true 설정 후 승인/반려를 실행하세요.',
    }
  }

  if (!UUID_RE.test(params.reviewId) || !UUID_RE.test(params.actorId)) {
    return { ok: false, code: 'INVALID_ID', error: '유효하지 않은 식별자입니다.' }
  }

  try {
    const supabase = createUntypedAdminClient()
    const { data, error } = await supabase.rpc('approve_dispatch_master_review', {
      p_review_id: params.reviewId,
      p_decision: params.decision,
      p_actor_id: params.actorId,
      p_notes: params.notes?.trim() || null,
    })

    if (error) {
      return { ok: false, code: 'RPC_ERROR', error: error.message }
    }

    const res = (data ?? {}) as { master_id?: string | null; code?: string | null }
    return {
      ok: true,
      masterId: res.master_id ?? null,
      generatedCode: res.code ?? null,
      error: null,
    }
  } catch (err: unknown) {
    return {
      ok: false,
      code: 'UNEXPECTED_ERROR',
      error: err instanceof Error ? err.message : 'TLJ 마스터 승인 처리 중 오류가 발생했습니다.',
    }
  }
}
