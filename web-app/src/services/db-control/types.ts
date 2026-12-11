import type { AuditSourceApp } from '@/services/audit-log.service'

export interface AppWriterActivity {
  id: AuditSourceApp
  label: string
  domain: string
  primaryTables: string[]
  lastActivityAt: string | null
  eventsLast24h: number
  totalRecords: number
  status: 'ACTIVE' | 'IDLE' | 'PENDING_DATA'
  note?: string
}

export interface DbConnectionStats {
  total: number
  active: number
  idle: number
  idle_in_transaction: number
  idle_in_tx_over_30s: number
  max_connections: number
}

export interface DbTableStat {
  table_name: string
  live_rows: number
  dead_rows: number
  total_bytes: number
  table_bytes: number
  index_bytes: number
  last_autovacuum: string | null
  last_autoanalyze: string | null
}

export interface DbMigrationEntry {
  version: string
  name: string | null
}

export interface DbTelemetrySnapshot {
  captured_at: string
  database_size_bytes: number
  connections: DbConnectionStats
  tables: DbTableStat[]
  recent_migrations: DbMigrationEntry[]
}

export interface DbActiveLockEntry {
  pid: number
  usename: string | null
  application_name: string | null
  state: string | null
  wait_event_type: string | null
  wait_event: string | null
  blocking_pids: number[]
  duration_ms: number
  sanitized_query: string
}

export interface SecurityLintPolicyFinding {
  table: string
  policy: string
  cmd: string
  roles: string[]
}

export interface SecurityLintReport {
  captured_at: string
  summary: {
    rls_disabled_count: number
    permissive_anon_policies_count: number
    security_definer_views_count: number
    mutable_search_path_funcs_count: number
    anon_executable_secdef_funcs_count: number
  }
  findings: {
    rls_disabled_tables: string[]
    permissive_anon_policies: SecurityLintPolicyFinding[]
    security_definer_views: string[]
    mutable_search_path_functions: string[]
    anon_executable_secdef_functions: string[]
  }
}

export interface AllocationIntegritySummary {
  tenant_id: string
  checked_at: string
  allocation_drift_count: number
  orphan_allocations_count: number
  cancelled_category_allocations_count: number
}

export interface ControlPlaneAuditRow {
  id: string
  tenant_id: string | null
  actor_name: string | null
  actor_role: string | null
  source_app: string
  action_type: string
  entity_type: string
  entity_id: string | null
  description: string
  diff_data: Record<string, unknown> | null
  created_at: string
}

export interface AuthLockoutRow {
  source: 'MOBILE_WORKER' | 'WMS_G_OPERATOR'
  identifier: string
  failed_count: number
  locked_until: string | null
  updated_at: string
  is_currently_locked: boolean
}

export interface GovernedApiKeyRow {
  id: string
  tenant_id: string
  name: string
  key_prefix: string
  permissions: string[]
  rate_limit_per_minute: number
  is_active: boolean
  last_used_at: string | null
  created_at: string
  is_stale_90d: boolean
}

export interface GovernedWebhookRow {
  id: string
  tenant_id: string
  url: string
  subscribed_events: string[]
  is_active: boolean
  last_triggered_at: string | null
  last_status_code: number | null
  failure_count: number
  created_at: string
}

export interface DbControlOverviewData {
  capturedAt: string
  dbStatus: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY'
  dbLatencyMs: number
  writeControlEnabled: boolean
  telemetry: DbTelemetrySnapshot | null
  securityLint: SecurityLintReport | null
  allocationIntegrity: AllocationIntegritySummary | null
  appWriters: AppWriterActivity[]
  recentAudits: ControlPlaneAuditRow[]
  dispatchStatus: {
    loadsCount: number
    pendingReviewsCount: number
    lastSyncRun: {
      status: string
      started_at: string
      rows_scanned: number
      new_candidates_added: number
    } | null
  }
}

export interface DbTelemetryDashboardData {
  capturedAt: string
  dbLatencyMs: number
  telemetry: DbTelemetrySnapshot | null
  activeLocks: DbActiveLockEntry[]
  lockouts: AuthLockoutRow[]
  pendingCutoverMigration: {
    filename: string
    reason: string
  } | null
}

export interface DbSecurityDashboardData {
  capturedAt: string
  securityLint: SecurityLintReport | null
  auditLogs: ControlPlaneAuditRow[]
  totalAuditCount: number
  apiKeys: GovernedApiKeyRow[]
  webhooks: GovernedWebhookRow[]
}

export type RepairableRuleId =
  | 'ALLOC_DRIFT'
  | 'ORPHAN_ALLOCATIONS'
  | 'CANCELLED_CATEGORY_ALLOCATIONS'

export type IntegritySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'

export interface IntegrityRuleResult {
  rule_id: string
  domain: string
  title: string
  severity: IntegritySeverity
  repairable: boolean
  count: number
  fingerprint: string
  samples: Array<Record<string, unknown>>
}

export interface IntegrityScanSnapshot {
  tenant_id: string
  scanned_at: string
  persisted: boolean
  rules: IntegrityRuleResult[]
}

export interface IntegrityFindingHistoryRow {
  id: string
  tenant_id: string | null
  rule_id: string
  domain: string
  severity: IntegritySeverity
  finding_count: number
  finding_fingerprint: string
  status: 'OPEN' | 'RESOLVED' | 'ACKNOWLEDGED'
  detected_at: string
  resolved_at: string | null
}

export interface IntegrityTenantOption {
  id: string
  code: string
  company_name: string
}

export interface IntegrityRepairPreview {
  tenant_id: string
  count: number
  target_ids: string[]
  snapshot_hash: string
  diff: Array<Record<string, unknown>>
}

export interface DbIntegrityDashboardData {
  capturedAt: string
  activeTenantId: string
  tenants: IntegrityTenantOption[]
  writeControlEnabled: boolean
  scan: IntegrityScanSnapshot | null
  history: IntegrityFindingHistoryRow[]
}

export type ExplorerDomain =
  | 'ALL'
  | 'ORDERAPP'
  | 'G-MANAGER'
  | 'WMS-G'
  | 'STORE-INV'
  | 'GLIFE-DISPATCH'
  | 'CORE'

export interface ExplorerTableMeta {
  name: string
  domains: Exclude<ExplorerDomain, 'ALL'>[]
  description: string
  defaultOrderCol: string
  liveRows: number
  totalBytes: number
}

export interface DbExplorerDashboardData {
  capturedAt: string
  selectedDomain: ExplorerDomain
  selectedTable: string
  tables: ExplorerTableMeta[]
  page: number
  pageSize: number
  totalRows: number
  columns: string[]
  redactedColumns: string[]
  maskedColumns: string[]
  rows: Array<Record<string, unknown>>
  error: string | null
}

export interface DispatchVehicleRow {
  id: string
  truck_code: string
  display_name: string
  source_origin: 'INTERNAL' | 'TLJ_SYNC' | string
  is_active: boolean
  updated_at: string
}

export interface DispatchDriverRow {
  id: string
  driver_code: string
  display_name: string
  source_origin: 'INTERNAL' | 'TLJ_SYNC' | string
  is_active: boolean
  updated_at: string
}

export interface DispatchLoadRow {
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
  vehicle_name: string | null
  driver_name: string | null
  order_no: string | null
}

export interface DispatchMasterReviewRow {
  id: string
  entity_type: 'TRUCK' | 'DRIVER' | string
  candidate_name: string
  source_ref: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | string
  detected_at: string
  reviewed_at: string | null
  notes: string | null
}

export interface DispatchAuditRow {
  id: string
  load_code: string | null
  actor_email: string | null
  action: string
  detail: string | null
  created_at: string
}

export interface DispatchTljSyncRunRow {
  id: string
  source_sheet_id: string
  status: string
  rows_scanned: number
  new_candidates_added: number
  error_message: string | null
  started_at: string
  finished_at: string | null
}

export interface DbDispatchDashboardData {
  capturedAt: string
  writeControlEnabled: boolean
  summary: {
    activeVehicles: number
    activeDrivers: number
    totalLoads: number
    pendingReviews: number
    reviewRequiredLoads: number
  }
  reviews: DispatchMasterReviewRow[]
  loads: DispatchLoadRow[]
  vehicles: DispatchVehicleRow[]
  drivers: DispatchDriverRow[]
  syncRuns: DispatchTljSyncRunRow[]
  auditLogs: DispatchAuditRow[]
}

export interface DbMonitorRunRow {
  id: string
  execution_id: string
  trigger_source: 'SCHEDULE' | 'MANUAL_ADMIN' | string
  scheduled_at: string | null
  status: 'SUCCESS' | 'DEGRADED' | 'FAILED' | string
  db_latency_ms: number | null
  connections_used_pct: number | null
  active_locks_count: number
  lint_warnings_count: number
  critical_integrity_count: number
  high_integrity_count: number
  alerts_dispatched: number
  alerts_suppressed: number
  summary_payload: Record<string, unknown>
  error_message: string | null
  actor_id: string | null
  started_at: string
  finished_at: string
}

export interface DbAlertDeliveryRow {
  id: string
  run_id: string | null
  tenant_id: string | null
  alert_key: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | string
  finding_fingerprint: string
  channel: 'WEBHOOK' | 'IN_APP' | 'EMAIL' | string
  delivery_status: 'SENT' | 'SUPPRESSED_DEBOUNCE' | 'SKIPPED_NO_CHANNEL' | 'FAILED' | string
  http_status: number | null
  title: string
  detail: Record<string, unknown>
  error_message: string | null
  sent_at: string
}

export interface DbMonitorRunOutcome {
  ok: boolean
  skippedDuplicate: boolean
  runId: string | null
  executionId: string
  status: 'SUCCESS' | 'DEGRADED' | 'FAILED'
  dbLatencyMs: number
  connectionsUsedPct: number | null
  activeLocksCount: number
  lintWarningsCount: number
  criticalIntegrityCount: number
  highIntegrityCount: number
  alertsDispatched: number
  alertsSuppressed: number
  alertsSkippedNoChannel: number
  alertsFailed: number
  error: string | null
}

export interface DbAlertsDashboardData {
  capturedAt: string
  scheduleName: string
  scheduleCron: string
  scheduleTimezone: string
  debounceMinutes: number
  webhookConfigured: boolean
  webhookSigningConfigured: boolean
  runs: DbMonitorRunRow[]
  deliveries: DbAlertDeliveryRow[]
  stats: {
    runsLast24h: number
    sentLast24h: number
    suppressedLast24h: number
    failedLast24h: number
    lastRunStatus: string | null
    lastRunAt: string | null
  }
}
