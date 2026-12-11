"use server"

import { requireAdmin, AuthError } from "@/lib/auth/guard"
import {
  createTenantApiKey,
  revokeTenantApiKey,
  registerTenantWebhook,
  deleteTenantWebhook,
  testWebhookPingAction,
} from "@/services/developer.service"

function toActor(user: { id: string; email?: string; role?: string }) {
  return {
    actorId: user.id,
    actorName: user.email || "관리자",
    actorRole: user.role || "ADMIN",
  }
}

export async function createApiKeyServerAction(formData: FormData) {
  try {
    const user = await requireAdmin()
    const name = String(formData.get("name") || "")
    const permissions = formData.getAll("permissions").map(String)
    return await createTenantApiKey(name, permissions, toActor(user))
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { error: err.message }
    }
    return { error: "API 키 발급 권한 검증에 실패했습니다." }
  }
}

export async function revokeApiKeyServerAction(keyId: string) {
  try {
    const user = await requireAdmin()
    return await revokeTenantApiKey(keyId, toActor(user))
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { success: false, error: err.message }
    }
    return { success: false, error: "API 키 폐기 권한 검증에 실패했습니다." }
  }
}

export async function registerWebhookServerAction(formData: FormData) {
  try {
    const user = await requireAdmin()
    const url = String(formData.get("url") || "")
    const events = formData.getAll("events").map(String)
    return await registerTenantWebhook(url, events, toActor(user))
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { error: err.message }
    }
    return { error: "웹훅 등록 권한 검증에 실패했습니다." }
  }
}

export async function deleteWebhookServerAction(webhookId: string) {
  try {
    const user = await requireAdmin()
    return await deleteTenantWebhook(webhookId, toActor(user))
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { success: false, error: err.message }
    }
    return { success: false, error: "웹훅 삭제 권한 검증에 실패했습니다." }
  }
}

export async function testWebhookPingServerAction(webhookId: string) {
  try {
    await requireAdmin()
    return await testWebhookPingAction(webhookId)
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { success: false, message: "", error: err.message }
    }
    return { success: false, message: "", error: "웹훅 테스트 권한 검증에 실패했습니다." }
  }
}
