import 'server-only'
import { createUntypedAdminClient } from '@/lib/supabase/admin'
import { applyPostgrestMultiSearch } from '@/lib/search-utils'
import type {
  ControlPlaneAuditRow,
  DbSecurityDashboardData,
  GovernedApiKeyRow,
  GovernedWebhookRow,
  SecurityLintReport,
} from './types'

export interface SecurityDashboardFilter {
  sourceApp?: string
  actionType?: string
  entityType?: string
  search?: string
  limit?: number
}

interface RawApiKeyRow {
  id: string
  tenant_id: string
  name: string
  key_prefix: string
  permissions: unknown
  rate_limit_per_minute: number
  is_active: boolean
  last_used_at: string | null
  created_at: string
}

interface RawWebhookRow {
  id: string
  tenant_id: string
  url: string
  subscribed_events: unknown
  is_active: boolean
  last_triggered_at: string | null
  last_status_code: number | null
  failure_count: number
  created_at: string
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000

/**
 * Phase 1 Read-Only Security Linter (Splinter-compatible DB RPC), Cross-App Audit Trail,
 * and API Key / Webhook governance (NEVER selects webhook secret_key or hashed_secret).
 */
export async function getDbSecurityDashboard(
  filter?: SecurityDashboardFilter
): Promise<DbSecurityDashboardData> {
  const supabase = createUntypedAdminClient()
  const limit = Math.min(Math.max(filter?.limit ?? 50, 10), 200)

  let auditQuery = supabase
    .from('audit_logs')
    .select(
      'id, tenant_id, actor_name, actor_role, source_app, action_type, entity_type, entity_id, description, diff_data, created_at',
      { count: 'exact' }
    )

  if (filter?.sourceApp && filter.sourceApp !== 'ALL') {
    auditQuery = auditQuery.eq('source_app', filter.sourceApp)
  }
  if (filter?.actionType && filter.actionType !== 'ALL') {
    auditQuery = auditQuery.eq('action_type', filter.actionType)
  }
  if (filter?.entityType && filter.entityType !== 'ALL') {
    auditQuery = auditQuery.eq('entity_type', filter.entityType)
  }
  if (filter?.search && filter.search.trim()) {
    auditQuery = applyPostgrestMultiSearch(
      auditQuery,
      ['description', 'actor_name', 'entity_id'],
      filter.search.trim()
    )
  }

  const [lintRes, auditRes, apiKeysRes, webhooksRes] = await Promise.all([
    supabase.rpc('admin_run_security_lint'),
    auditQuery.order('created_at', { ascending: false }).limit(limit),
    supabase
      .from('tenant_api_keys')
      .select('id, tenant_id, name, key_prefix, permissions, rate_limit_per_minute, is_active, last_used_at, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    // Strictly omit secret_key from SELECT
    supabase
      .from('tenant_webhooks')
      .select('id, tenant_id, url, subscribed_events, is_active, last_triggered_at, last_status_code, failure_count, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  const nowMs = Date.now()
  const apiKeys: GovernedApiKeyRow[] = (!apiKeysRes.error && Array.isArray(apiKeysRes.data)
    ? (apiKeysRes.data as RawApiKeyRow[])
    : []
  ).map((row) => {
    const refTime = row.last_used_at ? new Date(row.last_used_at).getTime() : new Date(row.created_at).getTime()
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      name: row.name,
      key_prefix: row.key_prefix,
      permissions: Array.isArray(row.permissions) ? row.permissions.map(String) : [],
      rate_limit_per_minute: row.rate_limit_per_minute,
      is_active: row.is_active,
      last_used_at: row.last_used_at,
      created_at: row.created_at,
      is_stale_90d: row.is_active && nowMs - refTime > NINETY_DAYS_MS,
    }
  })

  const webhooks: GovernedWebhookRow[] = (!webhooksRes.error && Array.isArray(webhooksRes.data)
    ? (webhooksRes.data as RawWebhookRow[])
    : []
  ).map((row) => ({
    id: row.id,
    tenant_id: row.tenant_id,
    url: row.url,
    subscribed_events: Array.isArray(row.subscribed_events) ? row.subscribed_events.map(String) : [],
    is_active: row.is_active,
    last_triggered_at: row.last_triggered_at,
    last_status_code: row.last_status_code,
    failure_count: row.failure_count,
    created_at: row.created_at,
  }))

  return {
    capturedAt: new Date().toISOString(),
    securityLint: (!lintRes.error && lintRes.data ? lintRes.data : null) as SecurityLintReport | null,
    auditLogs: (!auditRes.error && Array.isArray(auditRes.data)
      ? auditRes.data
      : []) as ControlPlaneAuditRow[],
    totalAuditCount: auditRes.count ?? 0,
    apiKeys,
    webhooks,
  }
}
