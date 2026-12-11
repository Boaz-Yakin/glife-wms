'use server'

import { revalidatePath } from 'next/cache'
import { AuthError, requirePlatformAdminWithMfa } from '@/lib/auth/guard'
import { processDispatchMasterReview } from '@/services/db-control/dispatch-control.service'

export async function reviewDispatchMasterAction(input: {
  reviewId: string
  decision: 'APPROVED' | 'REJECTED'
  notes?: string
}): Promise<{
  ok: boolean
  code?: string
  masterId?: string | null
  generatedCode?: string | null
  error: string | null
}> {
  try {
    const adminUser = await requirePlatformAdminWithMfa({
      requireRecentStepUp: true,
      maxStepUpAgeSeconds: 900,
    })

    const res = await processDispatchMasterReview({
      reviewId: input.reviewId,
      decision: input.decision,
      actorId: adminUser.id,
      notes: input.notes,
    })

    if (res.ok) {
      revalidatePath('/admin/db')
      revalidatePath('/admin/db/dispatch')
      revalidatePath('/admin/db/integrity')
      revalidatePath('/admin/db/security')
    }

    return res
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { ok: false, code: err.code, error: err.message }
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'TLJ 마스터 승인 처리 중 오류가 발생했습니다.',
    }
  }
}
