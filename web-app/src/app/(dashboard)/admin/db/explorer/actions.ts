'use server'

import { AuthError, requirePlatformAdminWithMfa } from '@/lib/auth/guard'
import { exportSanitizedTableCsv } from '@/services/db-control/explorer.service'

export async function exportExplorerTableCsvAction(tableName: string): Promise<{
  ok: boolean
  csv?: string
  filename?: string
  rowCount?: number
  code?: string
  error: string | null
}> {
  try {
    const adminUser = await requirePlatformAdminWithMfa()
    return await exportSanitizedTableCsv({
      tableName,
      actorId: adminUser.id,
      actorName: adminUser.email || 'Platform Admin',
    })
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return { ok: false, code: err.code, error: err.message }
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'CSV Export 중 오류가 발생했습니다.',
    }
  }
}
