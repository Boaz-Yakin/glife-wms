import 'server-only'
import { createUntypedAdminClient } from '@/lib/supabase/admin'
import { recordAuditEvent } from '@/services/audit-log.service'
import type {
  DbExplorerDashboardData,
  DbTelemetrySnapshot,
  ExplorerDomain,
  ExplorerTableMeta,
} from './types'

interface TableRegistryEntry {
  name: string
  domains: Exclude<ExplorerDomain, 'ALL'>[]
  description: string
  defaultOrderCol: string
}

const EXPLORER_TABLE_REGISTRY: readonly TableRegistryEntry[] = [
  // ORDERAPP / G-MANAGER
  { name: 'orders', domains: ['ORDERAPP', 'G-MANAGER', 'CORE'], description: 'B2B 주문 헤더 · 인보이스 · 휴지통 원장', defaultOrderCol: 'created_at' },
  { name: 'order_items', domains: ['ORDERAPP', 'G-MANAGER'], description: '주문 상세 품목 · 피킹 수량 · 단가', defaultOrderCol: 'created_at' },
  { name: 'order_item_allocations', domains: ['ORDERAPP', 'G-MANAGER'], description: '주문 품목별 로케이션 재고 할당 추적', defaultOrderCol: 'created_at' },
  { name: 'order_users', domains: ['ORDERAPP'], description: 'OrderAPP 발주 담당자 계정', defaultOrderCol: 'created_at' },
  { name: 'print_jobs', domains: ['G-MANAGER'], description: '피킹 티켓·인보이스 출력 큐', defaultOrderCol: 'created_at' },
  // WMS-G (CJ-Inv)
  { name: 'pallets', domains: ['WMS-G'], description: 'CJ 768슬롯 팔렛 마스터 · Double Stack', defaultOrderCol: 'updated_at' },
  { name: 'pallet_histories', domains: ['WMS-G'], description: '팔렛 입출고·이동 불변 감사 로그', defaultOrderCol: 'created_at' },
  { name: 'warehouse_operators', domains: ['WMS-G'], description: 'WMS-G 현장 작업자 마스터 (PIN 해시 보호)', defaultOrderCol: 'created_at' },
  { name: 'sandy_springs_items', domains: ['WMS-G'], description: 'Sandy Springs A4 품목 단위 재고 원장', defaultOrderCol: 'updated_at' },
  { name: 'sandy_springs_item_histories', domains: ['WMS-G'], description: 'Sandy Springs 품목 변동 이력', defaultOrderCol: 'created_at' },
  // STORE-INV
  { name: 'inventory_audits', domains: ['STORE-INV'], description: '매장 실사 세션 및 자동 발주 매핑', defaultOrderCol: 'created_at' },
  { name: 'inventory_audit_items', domains: ['STORE-INV'], description: '매장 실사 품목 상세·반품 내역', defaultOrderCol: 'created_at' },
  { name: 'store_item_targets', domains: ['STORE-INV'], description: '매장별 품목 기준 적정 재고 (PAR)', defaultOrderCol: 'updated_at' },
  { name: 'store_credits', domains: ['STORE-INV'], description: '매장 반품 및 자동 크레딧 원장', defaultOrderCol: 'created_at' },
  { name: 'store_item_prices', domains: ['STORE-INV', 'ORDERAPP'], description: '매장별 품목 계약 단가', defaultOrderCol: 'updated_at' },
  // GLIFE-DISPATCH
  { name: 'dispatch_loads', domains: ['GLIFE-DISPATCH'], description: '주간 트럭/기사 배차 원장 (order_id 연계)', defaultOrderCol: 'dispatch_date' },
  { name: 'dispatch_vehicles', domains: ['GLIFE-DISPATCH'], description: '배차 차량 마스터 (내부 + TLJ 승인본)', defaultOrderCol: 'updated_at' },
  { name: 'dispatch_drivers', domains: ['GLIFE-DISPATCH'], description: '배차 기사 마스터 (내부 + TLJ 승인본)', defaultOrderCol: 'updated_at' },
  { name: 'dispatch_master_reviews', domains: ['GLIFE-DISPATCH'], description: 'TLJ Read-Only 신규 차량/기사 승인 큐', defaultOrderCol: 'detected_at' },
  { name: 'dispatch_audit_logs', domains: ['GLIFE-DISPATCH'], description: '배차 불변 감사 로그', defaultOrderCol: 'created_at' },
  { name: 'dispatch_tlj_sync_runs', domains: ['GLIFE-DISPATCH'], description: 'TLJ 시트 읽기 전용 동기화 실행 이력', defaultOrderCol: 'started_at' },
  // CORE
  { name: 'items', domains: ['CORE', 'ORDERAPP', 'G-MANAGER'], description: '상품(SKU) · 바코드 · 단가 마스터', defaultOrderCol: 'updated_at' },
  { name: 'inventory', domains: ['CORE', 'ORDERAPP'], description: '로케이션별 실시간 재고 원장', defaultOrderCol: 'updated_at' },
  { name: 'locations', domains: ['CORE', 'WMS-G', 'G-MANAGER'], description: '창고 랙/스테이징 로케이션 마스터', defaultOrderCol: 'code' },
  { name: 'stores', domains: ['CORE', 'ORDERAPP', 'G-MANAGER'], description: '발주 매장 / 배송지 마스터', defaultOrderCol: 'created_at' },
  { name: 'clients', domains: ['CORE', 'ORDERAPP', 'WMS-G'], description: '3PL 화주사 마스터 (Food Depot / CJ / BBQ)', defaultOrderCol: 'created_at' },
  { name: 'partners', domains: ['CORE'], description: '제조사 · 공급사 마스터', defaultOrderCol: 'created_at' },
  { name: 'inventory_adjustments', domains: ['CORE'], description: '실사·출고·해체 재고 변동 감사 원장', defaultOrderCol: 'created_at' },
  { name: 'cycle_count_requests', domains: ['CORE'], description: '긴급/정기 재고 실사 요청 큐', defaultOrderCol: 'created_at' },
  { name: 'item_conversions', domains: ['CORE'], description: '멀티팩 → 낱개 번들 해체 규칙', defaultOrderCol: 'created_at' },
  { name: 'picking_waves', domains: ['CORE'], description: '웨이브 피킹 배치 원장', defaultOrderCol: 'created_at' },
  { name: 'tenants', domains: ['CORE'], description: 'SaaS 테넌트 마스터 (PII 자동 마스킹)', defaultOrderCol: 'created_at' },
  { name: 'users', domains: ['CORE'], description: '관리자 · 작업자 계정 (PII 자동 마스킹)', defaultOrderCol: 'created_at' },
  { name: 'audit_logs', domains: ['CORE'], description: '전사 크로스앱 불변 감사 원장', defaultOrderCol: 'created_at' },
  { name: 'integrity_findings', domains: ['CORE'], description: '크로스앱 정합성 스냅샷 이력', defaultOrderCol: 'detected_at' },
  { name: 'db_monitor_runs', domains: ['CORE'], description: 'Vercel Schedules 정기 DB 점검 실행 로그', defaultOrderCol: 'started_at' },
  { name: 'db_alert_deliveries', domains: ['CORE'], description: 'Fingerprint 디바운스 경보 발송·억제 이력', defaultOrderCol: 'sent_at' },
  { name: 'tenant_api_keys', domains: ['CORE'], description: 'Open REST API 키 원장 (해시 삭제)', defaultOrderCol: 'created_at' },
  { name: 'tenant_webhooks', domains: ['CORE'], description: '실시간 이벤트 웹훅 원장 (시크릿 삭제)', defaultOrderCol: 'created_at' },
  { name: 'system_settings', domains: ['CORE'], description: '시스템 동적 설정 (토큰/키 자동 삭제)', defaultOrderCol: 'updated_at' },
]

const ALLOWED_TABLE_MAP = new Map<string, TableRegistryEntry>(
  EXPLORER_TABLE_REGISTRY.map((entry) => [entry.name, entry])
)

// Secret columns: strictly replaced with "[REDACTED]" (never sent to browser or CSV)
const REDACTED_COLUMN_NAMES = new Set([
  'pin_code',
  'pin_hash',
  'secret_key',
  'hashed_secret',
  'password_hash',
  'password',
  'access_token',
  'refresh_token',
  'rest_api_key',
  'api_key',
])

// PII columns: partially masked for governance visibility without exposing raw personal data
const MASKED_PII_COLUMN_NAMES = new Set([
  'email',
  'contact_email',
  'created_by_email',
  'actor_email',
  'phone',
  'contact_phone',
  'tel',
  'business_number',
  'ip_address',
  'recipient_to',
  'recipient_cc',
])

function maskEmail(raw: string): string {
  const parts = raw.split('@')
  if (parts.length !== 2) return '***'
  const local = parts[0]
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2)
  return `${visible}***@${parts[1]}`
}

function maskPiiScalar(key: string, value: unknown): unknown {
  if (value === null || value === undefined) return value
  if (Array.isArray(value)) {
    return value.map((item) => maskPiiScalar(key, item))
  }
  const str = String(value).trim()
  if (!str) return str
  if (key.includes('email') || key.includes('recipient') || str.includes('@')) {
    return maskEmail(str)
  }
  if (str.length <= 4) return '****'
  return `${'*'.repeat(Math.min(6, str.length - 4))}${str.slice(-4)}`
}

function sanitizeJsonValue(val: unknown): unknown {
  if (val === null || val === undefined) return val
  if (Array.isArray(val)) return val.map(sanitizeJsonValue)
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      const lower = k.toLowerCase()
      if (REDACTED_COLUMN_NAMES.has(lower) || lower.includes('secret') || lower.includes('token') || lower.includes('password')) {
        out[k] = '[REDACTED]'
      } else if (MASKED_PII_COLUMN_NAMES.has(lower)) {
        out[k] = maskPiiScalar(lower, v)
      } else {
        out[k] = sanitizeJsonValue(v)
      }
    }
    return out
  }
  return val
}

function sanitizeRow(
  row: Record<string, unknown>,
  redactedSet: Set<string>,
  maskedSet: Set<string>
): Record<string, unknown> {
  const clean: Record<string, unknown> = {}
  for (const [col, val] of Object.entries(row)) {
    const lower = col.toLowerCase()
    if (REDACTED_COLUMN_NAMES.has(lower)) {
      redactedSet.add(col)
      clean[col] = '[REDACTED]'
    } else if (MASKED_PII_COLUMN_NAMES.has(lower)) {
      maskedSet.add(col)
      clean[col] = maskPiiScalar(lower, val)
    } else if (val !== null && typeof val === 'object') {
      clean[col] = sanitizeJsonValue(val)
    } else {
      clean[col] = val
    }
  }
  return clean
}

function toSafeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return ''
  let str = typeof val === 'object' ? JSON.stringify(val) : String(val)
  // Neutralize spreadsheet formula injection (=, +, -, @)
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`
  }
  return `"${str.replace(/"/g, '""')}"`
}

/**
 * Read-Only allowlisted table explorer with server-side PII & secret redaction.
 */
export async function getDbExplorerDashboard(params?: {
  domain?: string
  table?: string
  page?: number
}): Promise<DbExplorerDashboardData> {
  const supabase = createUntypedAdminClient()
  const validDomains: ReadonlySet<string> = new Set([
    'ALL',
    'ORDERAPP',
    'G-MANAGER',
    'WMS-G',
    'STORE-INV',
    'GLIFE-DISPATCH',
    'CORE',
  ])
  const selectedDomain = (
    params?.domain && validDomains.has(params.domain) ? params.domain : 'ALL'
  ) as ExplorerDomain

  const telemetryRes = await supabase.rpc('admin_get_db_telemetry')
  const telemetry = (!telemetryRes.error && telemetryRes.data
    ? telemetryRes.data
    : null) as DbTelemetrySnapshot | null

  const statByTable = new Map(
    (telemetry?.tables ?? []).map((t) => [t.table_name, t])
  )

  const filteredMeta: ExplorerTableMeta[] = EXPLORER_TABLE_REGISTRY
    .filter((entry) => selectedDomain === 'ALL' || entry.domains.includes(selectedDomain))
    .map((entry) => {
      const st = statByTable.get(entry.name)
      return {
        ...entry,
        liveRows: st?.live_rows ?? 0,
        totalBytes: st?.total_bytes ?? 0,
      }
    })

  const requestedTable = params?.table?.trim()
  const targetEntry =
    (requestedTable ? ALLOWED_TABLE_MAP.get(requestedTable) : undefined) ??
    ALLOWED_TABLE_MAP.get(filteredMeta[0]?.name || 'orders') ??
    EXPLORER_TABLE_REGISTRY[0]

  const page = Math.max(1, Number(params?.page) || 1)
  const pageSize = 50
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  const { data, count, error } = await supabase
    .from(targetEntry.name)
    .select('*', { count: 'exact' })
    .order(targetEntry.defaultOrderCol, { ascending: false })
    .range(from, to)

  if (error) {
    return {
      capturedAt: new Date().toISOString(),
      selectedDomain,
      selectedTable: targetEntry.name,
      tables: filteredMeta,
      page,
      pageSize,
      totalRows: 0,
      columns: [],
      redactedColumns: [],
      maskedColumns: [],
      rows: [],
      error: error.message,
    }
  }

  const redactedSet = new Set<string>()
  const maskedSet = new Set<string>()
  const rawRows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : []
  const sanitizedRows = rawRows.map((row) => sanitizeRow(row, redactedSet, maskedSet))
  const columns = sanitizedRows.length > 0 ? Object.keys(sanitizedRows[0]) : []

  return {
    capturedAt: new Date().toISOString(),
    selectedDomain,
    selectedTable: targetEntry.name,
    tables: filteredMeta,
    page,
    pageSize,
    totalRows: count ?? sanitizedRows.length,
    columns,
    redactedColumns: Array.from(redactedSet),
    maskedColumns: Array.from(maskedSet),
    rows: sanitizedRows,
    error: null,
  }
}

/**
 * Generates a PII/secret-sanitized CSV snapshot (up to 1,000 rows) for an allowlisted table
 * and ALWAYS writes an immutable `DATA_EXPORT` entry to `audit_logs`.
 */
export async function exportSanitizedTableCsv(params: {
  tableName: string
  actorId: string
  actorName: string
}): Promise<{
  ok: boolean
  csv?: string
  filename?: string
  rowCount?: number
  error: string | null
}> {
  const entry = ALLOWED_TABLE_MAP.get(params.tableName)
  if (!entry) {
    return {
      ok: false,
      error: `허용되지 않은 테이블입니다: ${params.tableName}`,
    }
  }

  try {
    const supabase = createUntypedAdminClient()
    const { data, error } = await supabase
      .from(entry.name)
      .select('*')
      .order(entry.defaultOrderCol, { ascending: false })
      .limit(1000)

    if (error) {
      return { ok: false, error: error.message }
    }

    const redactedSet = new Set<string>()
    const maskedSet = new Set<string>()
    const rawRows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : []
    const sanitizedRows = rawRows.map((row) => sanitizeRow(row, redactedSet, maskedSet))
    const columns = sanitizedRows.length > 0 ? Object.keys(sanitizedRows[0]) : []

    const csvLines = [
      columns.join(','),
      ...sanitizedRows.map((row) => columns.map((col) => toSafeCsvCell(row[col])).join(',')),
    ]

    const filename = `glife-db-${entry.name}-${new Date().toISOString().slice(0, 10)}.csv`

    // Mandatory immutable audit log before returning data
    await recordAuditEvent({
      tenantId: null,
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: 'SUPER_ADMIN',
      sourceApp: 'GLIFE-WEB-APP',
      actionType: 'DATA_EXPORT',
      entityType: 'SYSTEM',
      entityId: entry.name,
      description: `[DB Explorer] Sanitized CSV export of public.${entry.name} (${sanitizedRows.length} rows)`,
      diffData: {
        table: entry.name,
        domains: entry.domains,
        row_count: sanitizedRows.length,
        redacted_columns: Array.from(redactedSet),
        masked_columns: Array.from(maskedSet),
      },
    })

    return {
      ok: true,
      csv: csvLines.join('\n'),
      filename,
      rowCount: sanitizedRows.length,
      error: null,
    }
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'CSV Export 생성에 실패했습니다.',
    }
  }
}
