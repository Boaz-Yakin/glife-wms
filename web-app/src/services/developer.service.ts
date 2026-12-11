"use server"

import crypto from "crypto"
import { createUntypedAdminClient } from "@/lib/supabase/admin"
import { getCurrentTenant } from "@/lib/tenant/context"
import { dispatchWebhookEvent } from "@/lib/webhook-dispatcher"
import { recordAuditEvent } from "@/services/audit-log.service"

export interface TenantApiKey {
  id: string
  name: string
  key_prefix: string
  permissions: string[]
  rate_limit_per_minute: number
  is_active: boolean
  last_used_at?: string | null
  created_at: string
}

export interface TenantWebhook {
  id: string
  url: string
  subscribed_events: string[]
  is_active: boolean
  last_triggered_at?: string | null
  last_status_code?: number | null
  failure_count: number
  created_at: string
}

interface AuditActorContext {
  actorId?: string
  actorName?: string
  actorRole?: string
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

/**
 * 테넌트의 등록된 API 키 목록 조회
 */
export async function getTenantApiKeys(): Promise<{
  keys: TenantApiKey[]
  error: string | null
}> {
  try {
    const tenantCtx = await getCurrentTenant()
    const supabase = createUntypedAdminClient()

    const { data, error } = await supabase
      .from("tenant_api_keys")
      .select("id, name, key_prefix, permissions, rate_limit_per_minute, is_active, last_used_at, created_at")
      .eq("tenant_id", tenantCtx.tenantId)
      .order("created_at", { ascending: false })

    if (error) {
      console.warn("Failed to fetch tenant_api_keys:", error.message)
      return { keys: [], error: null }
    }

    return { keys: (data as TenantApiKey[] | null) ?? [], error: null }
  } catch (err: unknown) {
    return { keys: [], error: getErrorMessage(err, "API 키 목록 조회에 실패했습니다.") }
  }
}

/**
 * 신규 API 키 발급 (rawKey는 1회만 반환)
 */
export async function createTenantApiKey(
  name: string,
  permissions: string[] = ["read:inventory", "write:orders", "read:orders"],
  actor?: AuditActorContext
): Promise<{
  rawKey?: string
  newKey?: TenantApiKey
  error: string | null
}> {
  try {
    const tenantCtx = await getCurrentTenant()
    const supabase = createUntypedAdminClient()

    if (!name.trim()) {
      return { error: "API 키 명칭을 입력해주세요." }
    }

    const randomHex = crypto.randomBytes(24).toString("hex")
    const rawKey = `wms_live_${randomHex}`
    const keyPrefix = rawKey.substring(0, 16) + "..."
    const hashedSecret = crypto.createHash("sha256").update(rawKey).digest("hex")

    const { data, error } = await supabase
      .from("tenant_api_keys")
      .insert({
        tenant_id: tenantCtx.tenantId,
        name: name.trim(),
        key_prefix: keyPrefix,
        hashed_secret: hashedSecret,
        permissions,
        rate_limit_per_minute: 600,
        is_active: true,
      })
      .select("id, name, key_prefix, permissions, rate_limit_per_minute, is_active, last_used_at, created_at")
      .single()

    if (error || !data) {
      return { error: error?.message || "API 키 생성에 실패했습니다." }
    }

    const createdKey = data as TenantApiKey

    void recordAuditEvent({
      tenantId: tenantCtx.tenantId,
      actorId: actor?.actorId,
      actorName: actor?.actorName || "관리자",
      actorRole: actor?.actorRole || "ADMIN",
      sourceApp: "GLIFE-WEB-APP",
      actionType: "SECURITY_POLICY_UPDATE",
      entityType: "SYSTEM",
      entityId: createdKey.id,
      description: `신규 Open REST API 키 발급 ('${name.trim()}')`,
    })

    return {
      rawKey,
      newKey: createdKey,
      error: null,
    }
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "API 키 생성에 실패했습니다.") }
  }
}

/**
 * API 키 폐기/비활성화
 */
export async function revokeTenantApiKey(
  keyId: string,
  actor?: AuditActorContext
): Promise<{ success: boolean; error: string | null }> {
  try {
    const tenantCtx = await getCurrentTenant()
    const supabase = createUntypedAdminClient()

    const { error } = await supabase
      .from("tenant_api_keys")
      .update({ is_active: false })
      .eq("id", keyId)
      .eq("tenant_id", tenantCtx.tenantId)

    if (error) {
      return { success: false, error: error.message }
    }

    void recordAuditEvent({
      tenantId: tenantCtx.tenantId,
      actorId: actor?.actorId,
      actorName: actor?.actorName || "관리자",
      actorRole: actor?.actorRole || "ADMIN",
      sourceApp: "GLIFE-WEB-APP",
      actionType: "SECURITY_POLICY_UPDATE",
      entityType: "SYSTEM",
      entityId: keyId,
      description: "Open REST API 키 비활성화(폐기)",
    })

    return { success: true, error: null }
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "API 키 폐기에 실패했습니다.") }
  }
}

/**
 * 테넌트의 등록된 웹훅 엔드포인트 목록 조회
 * 보안 원칙(P0-7): secret_key는 절대 응답에 포함하지 않는다.
 */
export async function getTenantWebhooks(): Promise<{
  webhooks: TenantWebhook[]
  error: string | null
}> {
  try {
    const tenantCtx = await getCurrentTenant()
    const supabase = createUntypedAdminClient()

    const { data, error } = await supabase
      .from("tenant_webhooks")
      .select("id, url, subscribed_events, is_active, last_triggered_at, last_status_code, failure_count, created_at")
      .eq("tenant_id", tenantCtx.tenantId)
      .order("created_at", { ascending: false })

    if (error) {
      console.warn("Failed to fetch tenant_webhooks:", error.message)
      return { webhooks: [], error: null }
    }

    return { webhooks: (data as TenantWebhook[] | null) ?? [], error: null }
  } catch (err: unknown) {
    return { webhooks: [], error: getErrorMessage(err, "웹훅 목록 조회에 실패했습니다.") }
  }
}

/**
 * 신규 웹훅 엔드포인트 등록 (signingSecret은 생성 직후 1회만 반환)
 */
export async function registerTenantWebhook(
  url: string,
  subscribedEvents: string[],
  actor?: AuditActorContext
): Promise<{ webhook?: TenantWebhook; signingSecret?: string; error: string | null }> {
  try {
    const tenantCtx = await getCurrentTenant()
    const supabase = createUntypedAdminClient()

    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      return { error: "올바른 HTTP 또는 HTTPS URL 형식을 입력해주세요." }
    }

    const secretKey = `whsec_${crypto.randomBytes(24).toString("hex")}`

    const { data, error } = await supabase
      .from("tenant_webhooks")
      .insert({
        tenant_id: tenantCtx.tenantId,
        url: url.trim(),
        secret_key: secretKey,
        subscribed_events: subscribedEvents.length > 0 ? subscribedEvents : ["order.created", "order.fulfilled"],
        is_active: true,
      })
      .select("id, url, subscribed_events, is_active, last_triggered_at, last_status_code, failure_count, created_at")
      .single()

    if (error || !data) {
      return { error: error?.message || "웹훅 등록에 실패했습니다." }
    }

    const createdWebhook = data as TenantWebhook

    void recordAuditEvent({
      tenantId: tenantCtx.tenantId,
      actorId: actor?.actorId,
      actorName: actor?.actorName || "관리자",
      actorRole: actor?.actorRole || "ADMIN",
      sourceApp: "GLIFE-WEB-APP",
      actionType: "SECURITY_POLICY_UPDATE",
      entityType: "SYSTEM",
      entityId: createdWebhook.id,
      description: `신규 웹훅 엔드포인트 등록 (${url.trim()})`,
    })

    return { webhook: createdWebhook, signingSecret: secretKey, error: null }
  } catch (err: unknown) {
    return { error: getErrorMessage(err, "웹훅 등록에 실패했습니다.") }
  }
}

/**
 * 웹훅 엔드포인트 삭제
 */
export async function deleteTenantWebhook(
  webhookId: string,
  actor?: AuditActorContext
): Promise<{ success: boolean; error: string | null }> {
  try {
    const tenantCtx = await getCurrentTenant()
    const supabase = createUntypedAdminClient()

    const { error } = await supabase
      .from("tenant_webhooks")
      .delete()
      .eq("id", webhookId)
      .eq("tenant_id", tenantCtx.tenantId)

    if (error) {
      return { success: false, error: error.message }
    }

    void recordAuditEvent({
      tenantId: tenantCtx.tenantId,
      actorId: actor?.actorId,
      actorName: actor?.actorName || "관리자",
      actorRole: actor?.actorRole || "ADMIN",
      sourceApp: "GLIFE-WEB-APP",
      actionType: "SECURITY_POLICY_UPDATE",
      entityType: "SYSTEM",
      entityId: webhookId,
      description: "웹훅 엔드포인트 삭제",
    })

    return { success: true, error: null }
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "웹훅 삭제에 실패했습니다.") }
  }
}

/**
 * 웹훅 Ping 테스트 발송
 */
export async function testWebhookPingAction(webhookId: string): Promise<{
  success: boolean
  message: string
  error: string | null
}> {
  try {
    const tenantCtx = await getCurrentTenant()
    const result = await dispatchWebhookEvent(tenantCtx.tenantId, "ping", {
      webhook_id: webhookId,
      message: "Glife WMS Webhook connectivity ping test successful",
      ping_at: new Date().toISOString(),
    })

    if (result.errors.length > 0) {
      return { success: false, message: result.errors.join("; "), error: result.errors[0] }
    }

    return { success: true, message: "웹훅 Ping 테스트가 성공적으로 전송되었습니다.", error: null }
  } catch (err: unknown) {
    return { success: false, message: "", error: getErrorMessage(err, "웹훅 Ping 테스트 실패") }
  }
}
