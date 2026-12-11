import 'server-only'
import crypto from 'node:crypto'
import { createUntypedAdminClient } from '@/lib/supabase/admin'
import type {
  DbActiveLockEntry,
  DbAlertDeliveryRow,
  DbAlertsDashboardData,
  DbMonitorRunOutcome,
  DbMonitorRunRow,
  DbTelemetrySnapshot,
  IntegrityScanSnapshot,
  SecurityLintReport,
} from './types'

const DEFAULT_GLIFE_TENANT_ID = '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13'

export const DB_MONITOR_SCHEDULE_NAME = 'db-control-monitor'
export const DB_MONITOR_SCHEDULE_CRON = '0 */6 * * *'
export const DB_MONITOR_SCHEDULE_TIMEZONE = 'America/New_York'

const DEFAULT_DEBOUNCE_MINUTES = 360
const MIN_DEBOUNCE_MINUTES = 5
const MAX_DEBOUNCE_MINUTES = 10080

interface TenantRef {
  id: string
  code: string
  company_name: string
}

interface AlertCandidate {
  tenantId: string | null
  alertKey: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM'
  findingFingerprint: string
  title: string
  detail: Record<string, unknown>
}

interface DeliveryInsertRow {
  run_id: string
  tenant_id: string | null
  alert_key: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM'
  finding_fingerprint: string
  channel: 'WEBHOOK' | 'IN_APP'
  delivery_status: 'SENT' | 'SUPPRESSED_DEBOUNCE' | 'SKIPPED_NO_CHANNEL' | 'FAILED'
  http_status: number | null
  title: string
  detail: Record<string, unknown>
  error_message: string | null
  sent_at: string
}

export function getAlertDebounceMinutes(): number {
  const raw = process.env.DB_ALERT_DEBOUNCE_MINUTES
  if (!raw) return DEFAULT_DEBOUNCE_MINUTES
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed)) return DEFAULT_DEBOUNCE_MINUTES
  return Math.min(Math.max(parsed, MIN_DEBOUNCE_MINUTES), MAX_DEBOUNCE_MINUTES)
}

function getValidatedWebhookUrl(): string | null {
  const raw = process.env.DB_CONTROL_ALERT_WEBHOOK_URL?.trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex')
}

function buildWebhookPayload(params: {
  runId: string
  executionId: string
  triggerSource: 'SCHEDULE' | 'MANUAL_ADMIN'
  status: 'SUCCESS' | 'DEGRADED' | 'FAILED'
  triggeredAt: string
  metrics: {
    dbLatencyMs: number
    connectionsUsedPct: number | null
    activeLocksCount: number
    lintWarningsCount: number
    criticalIntegrityCount: number
    highIntegrityCount: number
  }
  alerts: AlertCandidate[]
}): Record<string, unknown> {
  const severityRank: Record<'CRITICAL' | 'HIGH' | 'MEDIUM', number> = {
    CRITICAL: 3,
    HIGH: 2,
    MEDIUM: 1,
  }
  const highestSeverity = params.alerts.reduce<'CRITICAL' | 'HIGH' | 'MEDIUM'>(
    (max, item) => (severityRank[item.severity] > severityRank[max] ? item.severity : max),
    'MEDIUM'
  )

  const headerLine = `[GLIFE DB Control Plane · ${highestSeverity}] ${params.alerts.length}건 이상 감지 (${params.triggerSource})`
  const metricLine = `Latency ${params.metrics.dbLatencyMs}ms | Conn ${params.metrics.connectionsUsedPct ?? '-'}% | Locks ${params.metrics.activeLocksCount} | Lint ${params.metrics.lintWarningsCount} | Critical ${params.metrics.criticalIntegrityCount} / High ${params.metrics.highIntegrityCount}`
  const bulletLines = params.alerts
    .slice(0, 12)
    .map((alert) => `• [${alert.severity}] ${alert.title} (${alert.alertKey})`)
  const extraCount = params.alerts.length > 12 ? `\n...외 ${params.alerts.length - 12}건` : ''

  const messageText = `${headerLine}\n${metricLine}\n${bulletLines.join('\n')}${extraCount}`.slice(0, 1900)

  return {
    text: messageText,
    content: messageText,
    event: 'glife.db_control.alert',
    severity: highestSeverity,
    run_id: params.runId,
    execution_id: params.executionId,
    trigger_source: params.triggerSource,
    status: params.status,
    triggered_at: params.triggeredAt,
    metrics: params.metrics,
    alerts: params.alerts.map((alert) => ({
      alert_key: alert.alertKey,
      severity: alert.severity,
      title: alert.title,
      finding_fingerprint: alert.findingFingerprint,
      tenant_id: alert.tenantId,
      detail: alert.detail,
    })),
  }
}

async function dispatchWebhookAlerts(params: {
  webhookUrl: string
  payload: Record<string, unknown>
}): Promise<{ ok: boolean; httpStatus: number | null; errorMessage: string | null }> {
  try {
    const body = JSON.stringify(params.payload)
    const timestamp = new Date().toISOString()
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'GLIFE-DB-Control-Plane/0.1.4',
      'X-GLIFE-Alert-Timestamp': timestamp,
    }

    const secret = process.env.DB_CONTROL_ALERT_WEBHOOK_SECRET?.trim()
    if (secret) {
      const signature = crypto
        .createHmac('sha256', secret)
        .update(`${timestamp}.${body}`)
        .digest('hex')
      headers['X-GLIFE-Alert-Signature'] = `sha256=${signature}`
    }

    const response = await fetch(params.webhookUrl, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(8000),
    })

    if (!response.ok) {
      return {
        ok: false,
        httpStatus: response.status,
        errorMessage: `Webhook endpoint returned HTTP ${response.status}`,
      }
    }

    return {
      ok: true,
      httpStatus: response.status,
      errorMessage: null,
    }
  } catch (err: unknown) {
    return {
      ok: false,
      httpStatus: null,
      errorMessage:
        err instanceof Error
          ? err.message.slice(0, 240)
          : 'Webhook delivery failed due to network error',
    }
  }
}

function asTelemetry(data: unknown): DbTelemetrySnapshot | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Partial<DbTelemetrySnapshot>
  if (!obj.connections || typeof obj.connections !== 'object') return null
  return obj as DbTelemetrySnapshot
}

function asActiveLocks(data: unknown): DbActiveLockEntry[] {
  if (Array.isArray(data)) {
    return data as DbActiveLockEntry[]
  }
  if (data && typeof data === 'object' && 'locks' in data) {
    const wrapped = (data as { locks?: unknown }).locks
    return Array.isArray(wrapped) ? (wrapped as DbActiveLockEntry[]) : []
  }
  return []
}

function asSecurityLint(data: unknown): SecurityLintReport | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Partial<SecurityLintReport>
  if (!obj.summary || typeof obj.summary !== 'object') return null
  return obj as SecurityLintReport
}

function asIntegrityScan(data: unknown): IntegrityScanSnapshot | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Partial<IntegrityScanSnapshot>
  if (!Array.isArray(obj.rules)) return null
  return obj as IntegrityScanSnapshot
}

/**
 * Execute an idempotent automated DB Control Plane inspection:
 * 1) Claim execution_id in public.db_monitor_runs (skips duplicates safely)
 * 2) Collect telemetry, active locks, security lint, and multi-tenant 11-rule integrity scans
 * 3) Evaluate alert candidates & debounce by (alert_key, finding_fingerprint) within DB_ALERT_DEBOUNCE_MINUTES
 * 4) Deliver undebounced alerts via HTTPS Webhook (HMAC-SHA256 optional) or record SKIPPED_NO_CHANNEL
 * 5) Persist run metrics, delivery rows, and immutable audit_logs entry
 */
export async function runAutomatedDbMonitor(params: {
  executionId: string
  triggerSource: 'SCHEDULE' | 'MANUAL_ADMIN'
  scheduledAt?: string | null
  actorId?: string | null
  actorName?: string | null
}): Promise<DbMonitorRunOutcome> {
  const startedAt = new Date().toISOString()
  const cleanExecutionId = params.executionId.trim()
  if (!cleanExecutionId) {
    throw new Error('executionId is required')
  }

  const supabase = createUntypedAdminClient()

  // 1. Atomic idempotency claim via UNIQUE(execution_id)
  const { data: claimedRun, error: claimErr } = await supabase
    .from('db_monitor_runs')
    .insert({
      execution_id: cleanExecutionId,
      trigger_source: params.triggerSource,
      scheduled_at: params.scheduledAt ?? null,
      status: 'SUCCESS',
      actor_id: params.actorId ?? null,
      started_at: startedAt,
      finished_at: startedAt,
    })
    .select('id')
    .single()

  if (claimErr) {
    const pgCode = (claimErr as { code?: string }).code
    if (pgCode === '23505') {
      return {
        ok: true,
        skippedDuplicate: true,
        runId: null,
        executionId: cleanExecutionId,
        status: 'SUCCESS',
        dbLatencyMs: 0,
        connectionsUsedPct: null,
        activeLocksCount: 0,
        lintWarningsCount: 0,
        criticalIntegrityCount: 0,
        highIntegrityCount: 0,
        alertsDispatched: 0,
        alertsSuppressed: 0,
        alertsSkippedNoChannel: 0,
        alertsFailed: 0,
        error: null,
      }
    }
    throw new Error(`Failed to initialize monitor run: ${claimErr.message}`)
  }

  const runId = String((claimedRun as { id: string }).id)

  try {
    // 2. Measure DB latency and load active tenants
    const pingStart = Date.now()
    const { data: tenantsData, error: tenantsErr } = await supabase
      .from('tenants')
      .select('id, code, company_name')
      .order('created_at', { ascending: true })
    const dbLatencyMs = Date.now() - pingStart

    if (tenantsErr) {
      throw new Error(`Tenant lookup failed: ${tenantsErr.message}`)
    }

    const tenants: TenantRef[] =
      Array.isArray(tenantsData) && tenantsData.length > 0
        ? (tenantsData as TenantRef[])
        : [{ id: DEFAULT_GLIFE_TENANT_ID, code: 'GLIFE', company_name: 'GLIFE' }]

    // 3. Collect telemetry, locks, lint, and per-tenant integrity scans in parallel
    const [telRes, locksRes, lintRes, ...scanResults] = await Promise.all([
      supabase.rpc('admin_get_db_telemetry'),
      supabase.rpc('admin_get_active_locks'),
      supabase.rpc('admin_run_security_lint'),
      ...tenants.map((tenant) =>
        supabase.rpc('admin_run_integrity_scan', {
          p_tenant_id: tenant.id,
          p_persist_findings: true,
        })
      ),
    ])

    const telemetry = !telRes.error ? asTelemetry(telRes.data) : null
    const activeLocks = !locksRes.error ? asActiveLocks(locksRes.data) : []
    const securityLint = !lintRes.error ? asSecurityLint(lintRes.data) : null

    const connectionsUsedPct =
      telemetry && telemetry.connections.max_connections > 0
        ? Math.round(
            (telemetry.connections.total / telemetry.connections.max_connections) * 10000
          ) / 100
        : null

    const activeLocksCount = activeLocks.length
    const blockingLocks = activeLocks.filter(
      (lock) => Array.isArray(lock.blocking_pids) && lock.blocking_pids.length > 0
    )

    const lintSummary = securityLint?.summary
    const lintWarningsCount = lintSummary
      ? lintSummary.rls_disabled_count +
        lintSummary.permissive_anon_policies_count +
        lintSummary.security_definer_views_count +
        lintSummary.mutable_search_path_funcs_count +
        lintSummary.anon_executable_secdef_funcs_count
      : 0

    let criticalIntegrityCount = 0
    let highIntegrityCount = 0
    const candidates: AlertCandidate[] = []
    const tenantSummaries: Array<Record<string, unknown>> = []

    // 4a. Telemetry & lock alert candidates
    if (dbLatencyMs > 1500) {
      const bucket = dbLatencyMs >= 3000 ? 'CRITICAL_3000MS' : 'HIGH_1500MS'
      candidates.push({
        tenantId: null,
        alertKey: 'TELEMETRY:DB_LATENCY_HIGH',
        severity: dbLatencyMs >= 3000 ? 'CRITICAL' : 'HIGH',
        findingFingerprint: sha256Hex(`latency:${bucket}`),
        title: `DB 응답 지연 감지 (${dbLatencyMs}ms)`,
        detail: { db_latency_ms: dbLatencyMs, threshold_ms: 1500 },
      })
    }

    if (connectionsUsedPct !== null && connectionsUsedPct >= 80) {
      const tier = connectionsUsedPct >= 90 ? 'CRITICAL_90' : 'HIGH_80'
      candidates.push({
        tenantId: null,
        alertKey: 'TELEMETRY:CONNECTIONS_HIGH',
        severity: connectionsUsedPct >= 90 ? 'CRITICAL' : 'HIGH',
        findingFingerprint: sha256Hex(`connections:${tier}`),
        title: `DB 커넥션 풀 점유율 경고 (${connectionsUsedPct}%)`,
        detail: {
          used_pct: connectionsUsedPct,
          total: telemetry?.connections.total ?? 0,
          max_connections: telemetry?.connections.max_connections ?? 0,
          active: telemetry?.connections.active ?? 0,
        },
      })
    }

    if (telemetry && telemetry.connections.idle_in_tx_over_30s > 0) {
      candidates.push({
        tenantId: null,
        alertKey: 'TELEMETRY:IDLE_IN_TX',
        severity: 'HIGH',
        findingFingerprint: sha256Hex(`idle_in_tx:${telemetry.connections.idle_in_tx_over_30s}`),
        title: `30초 초과 Idle-in-Transaction 세션 감지 (${telemetry.connections.idle_in_tx_over_30s}건)`,
        detail: {
          idle_in_transaction: telemetry.connections.idle_in_transaction,
          idle_in_tx_over_30s: telemetry.connections.idle_in_tx_over_30s,
        },
      })
    }

    if (blockingLocks.length > 0) {
      const lockSig = blockingLocks
        .map((lock) => `${lock.pid}:${[...lock.blocking_pids].sort().join(',')}:${lock.wait_event ?? ''}`)
        .sort()
        .join('|')
      candidates.push({
        tenantId: null,
        alertKey: 'TELEMETRY:ACTIVE_BLOCKING_LOCKS',
        severity: 'CRITICAL',
        findingFingerprint: sha256Hex(`blocking_locks:${lockSig}`),
        title: `DB 블로킹 락 경합 감지 (${blockingLocks.length}건)`,
        detail: {
          blocking_count: blockingLocks.length,
          total_active_locks: activeLocksCount,
          samples: blockingLocks.slice(0, 5).map((lock) => ({
            pid: lock.pid,
            blocking_pids: lock.blocking_pids,
            duration_ms: lock.duration_ms,
            wait_event: lock.wait_event,
          })),
        },
      })
    }

    // 4b. Security lint alert candidate
    if (securityLint && lintWarningsCount > 0) {
      const hasSevereLint =
        securityLint.summary.rls_disabled_count > 0 ||
        securityLint.summary.mutable_search_path_funcs_count > 0 ||
        securityLint.summary.anon_executable_secdef_funcs_count > 0

      const lintFpPayload = JSON.stringify({
        rls: [...securityLint.findings.rls_disabled_tables].sort(),
        anon: securityLint.findings.permissive_anon_policies
          .map((p) => `${p.table}:${p.policy}:${p.cmd}`)
          .sort(),
        views: [...securityLint.findings.security_definer_views].sort(),
        searchPath: [...securityLint.findings.mutable_search_path_functions].sort(),
        anonSecdef: [...securityLint.findings.anon_executable_secdef_functions].sort(),
      })

      candidates.push({
        tenantId: null,
        alertKey: 'SECURITY:LINT_FINDINGS',
        severity: hasSevereLint ? 'HIGH' : 'MEDIUM',
        findingFingerprint: sha256Hex(lintFpPayload),
        title: `보안 린터 경고 ${lintWarningsCount}건 감지`,
        detail: {
          summary: securityLint.summary,
        },
      })
    }

    // 4c. Cross-app integrity scan alert candidates (per tenant)
    tenants.forEach((tenant, idx) => {
      const scanRes = scanResults[idx]
      const scan = scanRes && !scanRes.error ? asIntegrityScan(scanRes.data) : null
      if (!scan) {
        tenantSummaries.push({
          tenant_id: tenant.id,
          tenant_code: tenant.code,
          error: scanRes?.error?.message ?? 'Scan unavailable',
        })
        return
      }

      let tenantCritical = 0
      let tenantHigh = 0
      const flaggedRules: Array<{ rule_id: string; severity: string; count: number }> = []

      for (const rule of scan.rules) {
        if (rule.count <= 0) continue
        if (rule.severity === 'CRITICAL') {
          criticalIntegrityCount += rule.count
          tenantCritical += rule.count
        } else if (rule.severity === 'HIGH') {
          highIntegrityCount += rule.count
          tenantHigh += rule.count
        }

        if (rule.severity === 'CRITICAL' || rule.severity === 'HIGH') {
          flaggedRules.push({
            rule_id: rule.rule_id,
            severity: rule.severity,
            count: rule.count,
          })
          candidates.push({
            tenantId: tenant.id,
            alertKey: `INTEGRITY:${rule.rule_id}:${tenant.code}`,
            severity: rule.severity,
            findingFingerprint: rule.fingerprint || sha256Hex(`${tenant.id}:${rule.rule_id}:${rule.count}`),
            title: `[${tenant.code}] ${rule.title} (${rule.count}건)`,
            detail: {
              tenant_id: tenant.id,
              tenant_code: tenant.code,
              rule_id: rule.rule_id,
              domain: rule.domain,
              count: rule.count,
              repairable: rule.repairable,
              samples: rule.samples.slice(0, 5),
            },
          })
        }
      }

      tenantSummaries.push({
        tenant_id: tenant.id,
        tenant_code: tenant.code,
        critical_count: tenantCritical,
        high_count: tenantHigh,
        flagged_rules: flaggedRules,
      })
    })

    // 5. Fingerprint debounce lookup (single batch query)
    const debounceMinutes = getAlertDebounceMinutes()
    const cutoffIso = new Date(Date.now() - debounceMinutes * 60_000).toISOString()
    const recentlySentKeys = new Set<string>()

    if (candidates.length > 0) {
      const uniqueAlertKeys = Array.from(new Set(candidates.map((c) => c.alertKey)))
      const { data: recentDeliveries } = await supabase
        .from('db_alert_deliveries')
        .select('alert_key, finding_fingerprint')
        .eq('delivery_status', 'SENT')
        .gte('sent_at', cutoffIso)
        .in('alert_key', uniqueAlertKeys)

      if (Array.isArray(recentDeliveries)) {
        for (const row of recentDeliveries as Array<{
          alert_key: string
          finding_fingerprint: string
        }>) {
          recentlySentKeys.add(`${row.alert_key}::${row.finding_fingerprint}`)
        }
      }
    }

    const toDispatch: AlertCandidate[] = []
    const suppressed: AlertCandidate[] = []

    for (const candidate of candidates) {
      const compositeKey = `${candidate.alertKey}::${candidate.findingFingerprint}`
      if (recentlySentKeys.has(compositeKey)) {
        suppressed.push(candidate)
      } else {
        toDispatch.push(candidate)
      }
    }

    const webhookUrl = getValidatedWebhookUrl()
    const nowIso = new Date().toISOString()
    const deliveryRows: DeliveryInsertRow[] = []

    for (const item of suppressed) {
      deliveryRows.push({
        run_id: runId,
        tenant_id: item.tenantId,
        alert_key: item.alertKey,
        severity: item.severity,
        finding_fingerprint: item.findingFingerprint,
        channel: webhookUrl ? 'WEBHOOK' : 'IN_APP',
        delivery_status: 'SUPPRESSED_DEBOUNCE',
        http_status: null,
        title: item.title,
        detail: item.detail,
        error_message: null,
        sent_at: nowIso,
      })
    }

    let alertsDispatched = 0
    let alertsSkippedNoChannel = 0
    let alertsFailed = 0

    const isDegradedBeforeDispatch =
      criticalIntegrityCount > 0 ||
      blockingLocks.length > 0 ||
      dbLatencyMs > 1500 ||
      (connectionsUsedPct !== null && connectionsUsedPct >= 80)

    if (toDispatch.length > 0) {
      if (!webhookUrl) {
        alertsSkippedNoChannel = toDispatch.length
        for (const item of toDispatch) {
          deliveryRows.push({
            run_id: runId,
            tenant_id: item.tenantId,
            alert_key: item.alertKey,
            severity: item.severity,
            finding_fingerprint: item.findingFingerprint,
            channel: 'IN_APP',
            delivery_status: 'SKIPPED_NO_CHANNEL',
            http_status: null,
            title: item.title,
            detail: item.detail,
            error_message: 'DB_CONTROL_ALERT_WEBHOOK_URL 미설정 (인앱 콘솔에만 기록됨)',
            sent_at: nowIso,
          })
        }
      } else {
        const webhookPayload = buildWebhookPayload({
          runId,
          executionId: cleanExecutionId,
          triggerSource: params.triggerSource,
          status: isDegradedBeforeDispatch ? 'DEGRADED' : 'SUCCESS',
          triggeredAt: nowIso,
          metrics: {
            dbLatencyMs,
            connectionsUsedPct,
            activeLocksCount,
            lintWarningsCount,
            criticalIntegrityCount,
            highIntegrityCount,
          },
          alerts: toDispatch,
        })

        const dispatchRes = await dispatchWebhookAlerts({
          webhookUrl,
          payload: webhookPayload,
        })

        if (dispatchRes.ok) {
          alertsDispatched = toDispatch.length
        } else {
          alertsFailed = toDispatch.length
        }

        for (const item of toDispatch) {
          deliveryRows.push({
            run_id: runId,
            tenant_id: item.tenantId,
            alert_key: item.alertKey,
            severity: item.severity,
            finding_fingerprint: item.findingFingerprint,
            channel: 'WEBHOOK',
            delivery_status: dispatchRes.ok ? 'SENT' : 'FAILED',
            http_status: dispatchRes.httpStatus,
            title: item.title,
            detail: item.detail,
            error_message: dispatchRes.errorMessage,
            sent_at: nowIso,
          })
        }
      }
    }

    const finalStatus: 'SUCCESS' | 'DEGRADED' | 'FAILED' =
      isDegradedBeforeDispatch || alertsFailed > 0 ? 'DEGRADED' : 'SUCCESS'
    const finishedAt = new Date().toISOString()

    // 6. Persist deliveries, finalize run row, and append immutable audit_logs
    if (deliveryRows.length > 0) {
      await supabase.from('db_alert_deliveries').insert(deliveryRows)
    }

    await supabase
      .from('db_monitor_runs')
      .update({
        status: finalStatus,
        db_latency_ms: dbLatencyMs,
        connections_used_pct: connectionsUsedPct,
        active_locks_count: activeLocksCount,
        lint_warnings_count: lintWarningsCount,
        critical_integrity_count: criticalIntegrityCount,
        high_integrity_count: highIntegrityCount,
        alerts_dispatched: alertsDispatched,
        alerts_suppressed: suppressed.length,
        summary_payload: {
          debounce_minutes: debounceMinutes,
          webhook_configured: Boolean(webhookUrl),
          alerts_skipped_no_channel: alertsSkippedNoChannel,
          alerts_failed: alertsFailed,
          blocking_locks_count: blockingLocks.length,
          tenants: tenantSummaries,
        },
        finished_at: finishedAt,
      })
      .eq('id', runId)

    await supabase.from('audit_logs').insert({
      tenant_id: null,
      actor_id: params.actorId ?? null,
      actor_name:
        params.triggerSource === 'SCHEDULE'
          ? `Vercel Schedule (${DB_MONITOR_SCHEDULE_NAME})`
          : params.actorName || 'SUPER_ADMIN',
      actor_role: params.triggerSource === 'SCHEDULE' ? 'SYSTEM' : 'SUPER_ADMIN',
      source_app: params.triggerSource === 'SCHEDULE' ? 'SYSTEM' : 'GLIFE-WEB-APP',
      action_type: 'SECURITY_POLICY_UPDATE',
      entity_type: 'SYSTEM',
      entity_id: runId,
      description: `DB 자동 점검 완료 (${finalStatus}) — Latency ${dbLatencyMs}ms, Critical ${criticalIntegrityCount}, High ${highIntegrityCount}, 발송 ${alertsDispatched} / 억제 ${suppressed.length}`,
      diff_data: {
        execution_id: cleanExecutionId,
        trigger_source: params.triggerSource,
        status: finalStatus,
        db_latency_ms: dbLatencyMs,
        connections_used_pct: connectionsUsedPct,
        active_locks_count: activeLocksCount,
        lint_warnings_count: lintWarningsCount,
        critical_integrity_count: criticalIntegrityCount,
        high_integrity_count: highIntegrityCount,
        alerts_dispatched: alertsDispatched,
        alerts_suppressed: suppressed.length,
        alerts_skipped_no_channel: alertsSkippedNoChannel,
        alerts_failed: alertsFailed,
      },
    })

    return {
      ok: true,
      skippedDuplicate: false,
      runId,
      executionId: cleanExecutionId,
      status: finalStatus,
      dbLatencyMs,
      connectionsUsedPct,
      activeLocksCount,
      lintWarningsCount,
      criticalIntegrityCount,
      highIntegrityCount,
      alertsDispatched,
      alertsSuppressed: suppressed.length,
      alertsSkippedNoChannel,
      alertsFailed,
      error: null,
    }
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message.slice(0, 500) : 'Unexpected monitor failure'
    await supabase
      .from('db_monitor_runs')
      .update({
        status: 'FAILED',
        error_message: errorMessage,
        finished_at: new Date().toISOString(),
      })
      .eq('id', runId)

    return {
      ok: false,
      skippedDuplicate: false,
      runId,
      executionId: cleanExecutionId,
      status: 'FAILED',
      dbLatencyMs: 0,
      connectionsUsedPct: null,
      activeLocksCount: 0,
      lintWarningsCount: 0,
      criticalIntegrityCount: 0,
      highIntegrityCount: 0,
      alertsDispatched: 0,
      alertsSuppressed: 0,
      alertsSkippedNoChannel: 0,
      alertsFailed: 0,
      error: errorMessage,
    }
  }
}

/**
 * Load automated monitor runs, debounced alert deliveries, and safe configuration flags for `/admin/db/alerts`.
 * Never returns webhook URL or HMAC signing secret.
 */
export async function getDbAlertsDashboard(): Promise<DbAlertsDashboardData> {
  const supabase = createUntypedAdminClient()
  const since24hIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const [runsRes, deliveriesRes, recent24hRunsRes, recent24hDeliveriesRes] = await Promise.all([
    supabase
      .from('db_monitor_runs')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(20),
    supabase
      .from('db_alert_deliveries')
      .select('*')
      .order('sent_at', { ascending: false })
      .limit(50),
    supabase
      .from('db_monitor_runs')
      .select('id', { count: 'exact', head: true })
      .gte('started_at', since24hIso),
    supabase
      .from('db_alert_deliveries')
      .select('delivery_status')
      .gte('sent_at', since24hIso),
  ])

  const runs: DbMonitorRunRow[] =
    !runsRes.error && Array.isArray(runsRes.data) ? (runsRes.data as DbMonitorRunRow[]) : []
  const deliveries: DbAlertDeliveryRow[] =
    !deliveriesRes.error && Array.isArray(deliveriesRes.data)
      ? (deliveriesRes.data as DbAlertDeliveryRow[])
      : []

  let sentLast24h = 0
  let suppressedLast24h = 0
  let failedLast24h = 0

  if (!recent24hDeliveriesRes.error && Array.isArray(recent24hDeliveriesRes.data)) {
    for (const row of recent24hDeliveriesRes.data as Array<{ delivery_status: string }>) {
      if (row.delivery_status === 'SENT') sentLast24h += 1
      else if (row.delivery_status === 'SUPPRESSED_DEBOUNCE') suppressedLast24h += 1
      else if (row.delivery_status === 'FAILED') failedLast24h += 1
    }
  }

  return {
    capturedAt: new Date().toISOString(),
    scheduleName: DB_MONITOR_SCHEDULE_NAME,
    scheduleCron: DB_MONITOR_SCHEDULE_CRON,
    scheduleTimezone: DB_MONITOR_SCHEDULE_TIMEZONE,
    debounceMinutes: getAlertDebounceMinutes(),
    webhookConfigured: Boolean(getValidatedWebhookUrl()),
    webhookSigningConfigured: Boolean(process.env.DB_CONTROL_ALERT_WEBHOOK_SECRET?.trim()),
    runs,
    deliveries,
    stats: {
      runsLast24h: recent24hRunsRes.count ?? 0,
      sentLast24h,
      suppressedLast24h,
      failedLast24h,
      lastRunStatus: runs[0]?.status ?? null,
      lastRunAt: runs[0]?.started_at ?? null,
    },
  }
}
