import 'server-only'
import { createUntypedAdminClient } from '@/lib/supabase/admin'
import type {
  DbIntegrityDashboardData,
  IntegrityFindingHistoryRow,
  IntegrityRepairPreview,
  IntegrityScanSnapshot,
  IntegrityTenantOption,
  RepairableRuleId,
} from './types'

const DEFAULT_GLIFE_TENANT_ID = '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function assertValidUuid(value: string, fieldName: string): void {
  if (!UUID_RE.test(value)) {
    throw new Error(`Invalid UUID for ${fieldName}`)
  }
}

export function isDbControlWriteEnabled(): boolean {
  return process.env.DB_CONTROL_WRITE_ENABLED === 'true'
}

/**
 * Load live read-only 11-rule cross-app integrity scan + finding history for a tenant.
 */
export async function getDbIntegrityDashboard(
  requestedTenantId?: string
): Promise<DbIntegrityDashboardData> {
  const supabase = createUntypedAdminClient()

  const { data: tenantsData } = await supabase
    .from('tenants')
    .select('id, code, company_name')
    .order('created_at', { ascending: true })

  const tenants: IntegrityTenantOption[] = Array.isArray(tenantsData)
    ? (tenantsData as IntegrityTenantOption[])
    : []

  const activeTenantId =
    requestedTenantId && UUID_RE.test(requestedTenantId)
      ? requestedTenantId
      : tenants[0]?.id || DEFAULT_GLIFE_TENANT_ID

  const [scanRes, historyRes] = await Promise.all([
    supabase.rpc('admin_run_integrity_scan', {
      p_tenant_id: activeTenantId,
      p_persist_findings: false,
    }),
    supabase
      .from('integrity_findings')
      .select('id, tenant_id, rule_id, domain, severity, finding_count, finding_fingerprint, status, detected_at, resolved_at')
      .eq('tenant_id', activeTenantId)
      .order('detected_at', { ascending: false })
      .limit(40),
  ])

  return {
    capturedAt: new Date().toISOString(),
    activeTenantId,
    tenants,
    writeControlEnabled: isDbControlWriteEnabled(),
    scan: (!scanRes.error && scanRes.data ? scanRes.data : null) as IntegrityScanSnapshot | null,
    history: (!historyRes.error && Array.isArray(historyRes.data)
      ? historyRes.data
      : []) as IntegrityFindingHistoryRow[],
  }
}

/**
 * Execute full 11-rule integrity scan and persist findings snapshot into `integrity_findings`.
 */
export async function runAndPersistIntegrityScan(
  tenantId: string
): Promise<{ scan: IntegrityScanSnapshot | null; error: string | null }> {
  try {
    assertValidUuid(tenantId, 'tenantId')
    const supabase = createUntypedAdminClient()
    const { data, error } = await supabase.rpc('admin_run_integrity_scan', {
      p_tenant_id: tenantId,
      p_persist_findings: true,
    })

    if (error) {
      return { scan: null, error: error.message }
    }

    return { scan: (data as IntegrityScanSnapshot) ?? null, error: null }
  } catch (err: unknown) {
    return {
      scan: null,
      error: err instanceof Error ? err.message : '정합성 스냅샷 실행에 실패했습니다.',
    }
  }
}

/**
 * Pure-SELECT Dry-Run preview for a repairable integrity rule (returns deterministic snapshot_hash).
 */
export async function previewIntegrityRepair(
  ruleId: RepairableRuleId,
  tenantId: string,
  limit = 100
): Promise<{ preview: IntegrityRepairPreview | null; error: string | null }> {
  try {
    assertValidUuid(tenantId, 'tenantId')
    const supabase = createUntypedAdminClient()
    const safeLimit = Math.min(Math.max(limit, 1), 500)

    const rpcMap: Record<RepairableRuleId, string> = {
      ALLOC_DRIFT: 'admin_preview_repair_allocations',
      ORPHAN_ALLOCATIONS: 'admin_preview_release_orphan_allocations',
      CANCELLED_CATEGORY_ALLOCATIONS: 'admin_preview_release_cancelled_cat_allocations',
    }

    const rpcName = rpcMap[ruleId]
    if (!rpcName) {
      return { preview: null, error: `지원하지 않는 복구 룰입니다: ${ruleId}` }
    }

    const { data, error } = await supabase.rpc(rpcName, {
      p_tenant_id: tenantId,
      p_limit: safeLimit,
    })

    if (error) {
      return { preview: null, error: error.message }
    }

    return { preview: (data as IntegrityRepairPreview) ?? null, error: null }
  } catch (err: unknown) {
    return {
      preview: null,
      error: err instanceof Error ? err.message : 'Dry-Run 미리보기 조회에 실패했습니다.',
    }
  }
}

/**
 * Safe-Write Stage 3 (Apply):
 * Enforces Kill Switch (`DB_CONTROL_WRITE_ENABLED=true`), reason length, target UUIDs,
 * and delegates atomic FOR UPDATE NOWAIT + snapshot_hash ABA verification + audit_logs insert to DB RPC.
 */
export async function applyIntegrityRepair(params: {
  ruleId: RepairableRuleId
  tenantId: string
  targetIds: string[]
  snapshotHash: string
  reason: string
  actorId: string
}): Promise<{
  ok: boolean
  applied: number
  snapshotHash?: string
  code?: string
  error: string | null
}> {
  if (!isDbControlWriteEnabled()) {
    return {
      ok: false,
      applied: 0,
      code: 'WRITE_KILL_SWITCH_ACTIVE',
      error:
        '쓰기 Kill Switch가 활성화되어 있습니다. 서버 환경변수 DB_CONTROL_WRITE_ENABLED=true 설정 후 실행하세요.',
    }
  }

  try {
    assertValidUuid(params.tenantId, 'tenantId')
    assertValidUuid(params.actorId, 'actorId')
    for (const id of params.targetIds) {
      assertValidUuid(id, 'targetId')
    }

    const cleanReason = params.reason.trim()
    if (cleanReason.length < 5) {
      return {
        ok: false,
        applied: 0,
        code: 'INVALID_REASON',
        error: '복구 사유를 5자 이상 입력해주세요.',
      }
    }

    if (!params.snapshotHash.trim()) {
      return {
        ok: false,
        applied: 0,
        code: 'MISSING_SNAPSHOT_HASH',
        error: '미리보기 snapshot_hash가 누락되었습니다. 미리보기를 다시 실행하세요.',
      }
    }

    const supabase = createUntypedAdminClient()

    let rpcName: string
    let rpcArgs: Record<string, unknown>

    if (params.ruleId === 'ALLOC_DRIFT') {
      rpcName = 'admin_apply_repair_allocations'
      rpcArgs = {
        p_tenant_id: params.tenantId,
        p_target_inventory_ids: params.targetIds,
        p_snapshot_hash: params.snapshotHash,
        p_reason: cleanReason,
        p_actor_id: params.actorId,
      }
    } else if (params.ruleId === 'ORPHAN_ALLOCATIONS') {
      rpcName = 'admin_apply_release_orphan_allocations'
      rpcArgs = {
        p_tenant_id: params.tenantId,
        p_target_allocation_ids: params.targetIds,
        p_snapshot_hash: params.snapshotHash,
        p_reason: cleanReason,
        p_actor_id: params.actorId,
      }
    } else if (params.ruleId === 'CANCELLED_CATEGORY_ALLOCATIONS') {
      rpcName = 'admin_apply_release_cancelled_cat_allocations'
      rpcArgs = {
        p_tenant_id: params.tenantId,
        p_target_allocation_ids: params.targetIds,
        p_snapshot_hash: params.snapshotHash,
        p_reason: cleanReason,
        p_actor_id: params.actorId,
      }
    } else {
      return {
        ok: false,
        applied: 0,
        code: 'UNSUPPORTED_RULE',
        error: `자동 복구가 허용되지 않은 룰입니다: ${params.ruleId}`,
      }
    }

    const { data, error } = await supabase.rpc(rpcName, rpcArgs)
    if (error) {
      const isStale = /CONFLICT_STALE_PREVIEW/i.test(error.message)
      return {
        ok: false,
        applied: 0,
        code: isStale ? 'CONFLICT_STALE_PREVIEW' : 'RPC_ERROR',
        error: error.message,
      }
    }

    const resObj = (data ?? {}) as { applied?: number; snapshot_hash?: string }
    return {
      ok: true,
      applied: Number(resObj.applied ?? 0),
      snapshotHash: resObj.snapshot_hash,
      error: null,
    }
  } catch (err: unknown) {
    return {
      ok: false,
      applied: 0,
      code: 'UNEXPECTED_ERROR',
      error: err instanceof Error ? err.message : '복구 적용 중 오류가 발생했습니다.',
    }
  }
}
