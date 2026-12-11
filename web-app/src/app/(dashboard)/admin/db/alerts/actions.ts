'use server'

import crypto from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { AuthError, requirePlatformAdminWithMfa } from '@/lib/auth/guard'
import { runAutomatedDbMonitor } from '@/services/db-control/monitor.service'
import type { DbMonitorRunOutcome } from '@/services/db-control/types'

export async function triggerManualDbMonitorAction(): Promise<{
  ok: boolean
  outcome: DbMonitorRunOutcome | null
  code?: string
  error: string | null
}> {
  try {
    const adminUser = await requirePlatformAdminWithMfa()
    const executionId = `manual:${crypto.randomUUID()}`
    const outcome = await runAutomatedDbMonitor({
      executionId,
      triggerSource: 'MANUAL_ADMIN',
      scheduledAt: new Date().toISOString(),
      actorId: adminUser.id,
      actorName: adminUser.email || 'SUPER_ADMIN',
    })

    revalidatePath('/admin/db')
    revalidatePath('/admin/db/alerts')
    revalidatePath('/admin/db/integrity')
    revalidatePath('/admin/db/security')

    return {
      ok: outcome.ok,
      outcome,
      error: outcome.error,
    }
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return {
        ok: false,
        outcome: null,
        code: err.code,
        error: err.message,
      }
    }
    return {
      ok: false,
      outcome: null,
      error: err instanceof Error ? err.message : '수동 DB 자동 점검 실행에 실패했습니다.',
    }
  }
}
