'use server'

import { revalidatePath } from 'next/cache'
import { AuthError, requirePlatformAdminWithMfa } from '@/lib/auth/guard'
import {
  applyIntegrityRepair,
  previewIntegrityRepair,
  runAndPersistIntegrityScan,
} from '@/services/db-control/integrity.service'
import type {
  IntegrityRepairPreview,
  IntegrityScanSnapshot,
  RepairableRuleId,
} from '@/services/db-control/types'

export async function runIntegrityScanAction(tenantId: string): Promise<{
  ok: boolean
  scan: IntegrityScanSnapshot | null
  code?: string
  error: string | null
}> {
  try {
    await requirePlatformAdminWithMfa()
    const res = await runAndPersistIntegrityScan(tenantId)
    if (res.error) {
      return { ok: false, scan: null, error: res.error }
    }
    revalidatePath('/admin/db')
    revalidatePath('/admin/db/integrity')
    return { ok: true, scan: res.scan, error: null }
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { ok: false, scan: null, code: err.code, error: err.message }
    }
    return {
      ok: false,
      scan: null,
      error: err instanceof Error ? err.message : '스냅샷 저장 중 오류가 발생했습니다.',
    }
  }
}

export async function previewIntegrityRepairAction(
  ruleId: RepairableRuleId,
  tenantId: string
): Promise<{
  ok: boolean
  preview: IntegrityRepairPreview | null
  code?: string
  error: string | null
}> {
  try {
    await requirePlatformAdminWithMfa()
    const res = await previewIntegrityRepair(ruleId, tenantId, 100)
    if (res.error) {
      return { ok: false, preview: null, error: res.error }
    }
    return { ok: true, preview: res.preview, error: null }
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { ok: false, preview: null, code: err.code, error: err.message }
    }
    return {
      ok: false,
      preview: null,
      error: err instanceof Error ? err.message : '미리보기 실행에 실패했습니다.',
    }
  }
}

export async function applyIntegrityRepairAction(input: {
  ruleId: RepairableRuleId
  tenantId: string
  targetIds: string[]
  snapshotHash: string
  reason: string
}): Promise<{
  ok: boolean
  applied: number
  snapshotHash?: string
  code?: string
  error: string | null
}> {
  try {
    // Enforce AAL2 + recent 15-minute TOTP Step-up verification on every write/apply action
    const adminUser = await requirePlatformAdminWithMfa({
      requireRecentStepUp: true,
      maxStepUpAgeSeconds: 900,
    })

    const res = await applyIntegrityRepair({
      ruleId: input.ruleId,
      tenantId: input.tenantId,
      targetIds: input.targetIds,
      snapshotHash: input.snapshotHash,
      reason: input.reason,
      actorId: adminUser.id,
    })

    if (res.ok) {
      // Refresh findings snapshot after successful repair so OPEN findings resolve automatically
      await runAndPersistIntegrityScan(input.tenantId)
      revalidatePath('/admin/db')
      revalidatePath('/admin/db/integrity')
      revalidatePath('/admin/db/security')
    }

    return res
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return {
        ok: false,
        applied: 0,
        code: err.code,
        error: err.message,
      }
    }
    return {
      ok: false,
      applied: 0,
      error: err instanceof Error ? err.message : '복구 실행 중 오류가 발생했습니다.',
    }
  }
}
