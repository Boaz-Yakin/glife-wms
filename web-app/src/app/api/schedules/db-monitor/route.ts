import { handleSchedule } from '@vercel/schedules'
import { runAutomatedDbMonitor } from '@/services/db-control/monitor.service'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Private Vercel Schedule target (`schedule/v1beta`).
 * Not publicly invokable — only Vercel Schedules dispatches signed CloudEvents here.
 * Idempotent per `metadata.executionId` via `public.db_monitor_runs.execution_id` UNIQUE constraint.
 */
export const POST = handleSchedule(async (metadata) => {
  const outcome = await runAutomatedDbMonitor({
    executionId: metadata.executionId,
    triggerSource: 'SCHEDULE',
    scheduledAt: metadata.scheduledAt.toISOString(),
  })

  if (!outcome.ok) {
    throw new Error(outcome.error || 'Scheduled DB monitor execution failed')
  }
})
