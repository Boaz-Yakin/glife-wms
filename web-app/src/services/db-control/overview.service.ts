import 'server-only'
import { createUntypedAdminClient } from '@/lib/supabase/admin'
import type {
  AllocationIntegritySummary,
  AppWriterActivity,
  ControlPlaneAuditRow,
  DbControlOverviewData,
  DbTelemetrySnapshot,
  SecurityLintReport,
} from './types'

const GLIFE_TENANT_ID = '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13'

interface LatestRow {
  updated_at?: string | null
  created_at?: string | null
  last_used_at?: string | null
}

async function probeTableActivity(
  table: string,
  timestampCol: 'updated_at' | 'created_at' | 'last_used_at',
  since24hIso: string
): Promise<{ lastAt: string | null; count24h: number; total: number }> {
  const supabase = createUntypedAdminClient()
  const [latestRes, count24hRes, totalRes] = await Promise.all([
    supabase
      .from(table)
      .select(timestampCol)
      .not(timestampCol, 'is', null)
      .order(timestampCol, { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from(table)
      .select('id', { count: 'exact', head: true })
      .gte(timestampCol, since24hIso),
    supabase.from(table).select('id', { count: 'exact', head: true }),
  ])

  const row = (latestRes.data ?? null) as LatestRow | null
  const lastAt =
    timestampCol === 'updated_at'
      ? (row?.updated_at ?? null)
      : timestampCol === 'last_used_at'
        ? (row?.last_used_at ?? null)
        : (row?.created_at ?? null)

  return {
    lastAt,
    count24h: count24hRes.count ?? 0,
    total: totalRes.count ?? 0,
  }
}

function classifyWriterStatus(lastAt: string | null, total: number): 'ACTIVE' | 'IDLE' | 'PENDING_DATA' {
  if (total === 0 && !lastAt) return 'PENDING_DATA'
  if (!lastAt) return 'IDLE'
  const ageMs = Date.now() - new Date(lastAt).getTime()
  return ageMs <= 7 * 24 * 60 * 60 * 1000 ? 'ACTIVE' : 'IDLE'
}

/**
 * Phase 1 Read-Only Control Tower overview across Shared Supabase + 6+1 concurrent app writers.
 */
export async function getDbControlOverview(): Promise<DbControlOverviewData> {
  const supabase = createUntypedAdminClient()
  const since24hIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const pingStart = Date.now()
  const pingRes = await supabase.from('tenants').select('id').limit(1)
  const dbLatencyMs = Date.now() - pingStart
  const dbStatus: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY' = pingRes.error
    ? 'UNHEALTHY'
    : dbLatencyMs > 1500
      ? 'DEGRADED'
      : 'HEALTHY'

  const [
    telemetryRes,
    lintRes,
    allocDiagRes,
    recentAuditRes,
    ordersProbe,
    invoicedProbe,
    palletsProbe,
    adjustmentsProbe,
    storeAuditsProbe,
    apiKeysProbe,
    dispatchLoadsProbe,
    dispatchPendingReviewsRes,
    dispatchSyncRunRes,
  ] = await Promise.all([
    supabase.rpc('admin_get_db_telemetry'),
    supabase.rpc('admin_run_security_lint'),
    supabase.rpc('admin_diagnose_allocations', { p_tenant_id: GLIFE_TENANT_ID }),
    supabase
      .from('audit_logs')
      .select('id, tenant_id, actor_name, actor_role, source_app, action_type, entity_type, entity_id, description, diff_data, created_at')
      .order('created_at', { ascending: false })
      .limit(15),
    probeTableActivity('orders', 'created_at', since24hIso),
    probeTableActivity('orders', 'updated_at', since24hIso),
    probeTableActivity('pallet_histories', 'created_at', since24hIso),
    probeTableActivity('inventory_adjustments', 'created_at', since24hIso),
    probeTableActivity('inventory_audits', 'updated_at', since24hIso),
    probeTableActivity('tenant_api_keys', 'last_used_at', since24hIso),
    probeTableActivity('dispatch_loads', 'updated_at', since24hIso),
    supabase
      .from('dispatch_master_reviews')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'PENDING'),
    supabase
      .from('dispatch_tlj_sync_runs')
      .select('status, started_at, rows_scanned, new_candidates_added')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const appWriters: AppWriterActivity[] = [
    {
      id: 'ORDERAPP',
      label: 'ORDERAPP',
      domain: 'B2B 매장 발주 · 가용재고 할당',
      primaryTables: ['orders', 'order_items', 'order_item_allocations', 'order_users'],
      lastActivityAt: ordersProbe.lastAt,
      eventsLast24h: ordersProbe.count24h,
      totalRecords: ordersProbe.total,
      status: classifyWriterStatus(ordersProbe.lastAt, ordersProbe.total),
      note: '서버 service_role 경유',
    },
    {
      id: 'G-MANAGER',
      label: 'G-MANAGER',
      domain: '피킹 티켓 · 카테고리 인보이스 · 출고',
      primaryTables: ['orders', 'order_items', 'print_jobs'],
      lastActivityAt: invoicedProbe.lastAt,
      eventsLast24h: invoicedProbe.count24h,
      totalRecords: invoicedProbe.total,
      status: classifyWriterStatus(invoicedProbe.lastAt, invoicedProbe.total),
      note: '인보이스 채번·결번 공유',
    },
    {
      id: 'WMS-G',
      label: 'WMS-G (CJ-Inv)',
      domain: 'CJ 768슬롯 팔렛 · Double Stack · Sandy Springs',
      primaryTables: ['pallets', 'pallet_histories', 'warehouse_operators', 'sandy_springs_items'],
      lastActivityAt: palletsProbe.lastAt,
      eventsLast24h: palletsProbe.count24h,
      totalRecords: palletsProbe.total,
      status: classifyWriterStatus(palletsProbe.lastAt, palletsProbe.total),
      note: 'Vercel 재배포 후 anon 차단 적용 대기',
    },
    {
      id: 'MOBILE-APP',
      label: 'WMS Mobile-App',
      domain: '현장 피킹 · 적치 · 순환실사',
      primaryTables: ['inventory', 'inventory_adjustments', 'cycle_count_requests'],
      lastActivityAt: adjustmentsProbe.lastAt,
      eventsLast24h: adjustmentsProbe.count24h,
      totalRecords: adjustmentsProbe.total,
      status: classifyWriterStatus(adjustmentsProbe.lastAt, adjustmentsProbe.total),
      note: 'Supabase Auth (authenticated)',
    },
    {
      id: 'STORE-INV',
      label: 'Store-Inv',
      domain: '매장 PAR 실사 · 자동 발주 · 크레딧',
      primaryTables: ['inventory_audits', 'store_item_targets', 'store_credits'],
      lastActivityAt: storeAuditsProbe.lastAt,
      eventsLast24h: storeAuditsProbe.count24h,
      totalRecords: storeAuditsProbe.total,
      status: classifyWriterStatus(storeAuditsProbe.lastAt, storeAuditsProbe.total),
    },
    {
      id: 'GLIFE-DISPATCH',
      label: 'GLIFE-DISPATCH',
      domain: '주간 트럭/기사 배차 · TLJ Read-Only 승인 큐',
      primaryTables: ['dispatch_loads', 'dispatch_vehicles', 'dispatch_drivers', 'dispatch_master_reviews'],
      lastActivityAt: dispatchLoadsProbe.lastAt,
      eventsLast24h: dispatchLoadsProbe.count24h,
      totalRecords: dispatchLoadsProbe.total,
      status: classifyWriterStatus(dispatchLoadsProbe.lastAt, dispatchLoadsProbe.total),
      note: 'Shared Supabase 스키마 이관 완료',
    },
    {
      id: 'OPEN-API',
      label: 'Headless Open API',
      domain: '외부 ERP / Webhook 연동 (/api/v1/*)',
      primaryTables: ['tenant_api_keys', 'tenant_webhooks'],
      lastActivityAt: apiKeysProbe.lastAt,
      eventsLast24h: apiKeysProbe.count24h,
      totalRecords: apiKeysProbe.total,
      status: classifyWriterStatus(apiKeysProbe.lastAt, apiKeysProbe.total),
    },
  ]

  return {
    capturedAt: new Date().toISOString(),
    dbStatus,
    dbLatencyMs,
    writeControlEnabled: process.env.DB_CONTROL_WRITE_ENABLED === 'true',
    telemetry: (!telemetryRes.error && telemetryRes.data ? telemetryRes.data : null) as DbTelemetrySnapshot | null,
    securityLint: (!lintRes.error && lintRes.data ? lintRes.data : null) as SecurityLintReport | null,
    allocationIntegrity: (!allocDiagRes.error && allocDiagRes.data ? allocDiagRes.data : null) as AllocationIntegritySummary | null,
    appWriters,
    recentAudits: (!recentAuditRes.error && recentAuditRes.data ? recentAuditRes.data : []) as ControlPlaneAuditRow[],
    dispatchStatus: {
      loadsCount: dispatchLoadsProbe.total,
      pendingReviewsCount: dispatchPendingReviewsRes.count ?? 0,
      lastSyncRun: dispatchSyncRunRes.data
        ? {
            status: String(dispatchSyncRunRes.data.status),
            started_at: String(dispatchSyncRunRes.data.started_at),
            rows_scanned: Number(dispatchSyncRunRes.data.rows_scanned ?? 0),
            new_candidates_added: Number(dispatchSyncRunRes.data.new_candidates_added ?? 0),
          }
        : null,
    },
  }
}
