import * as React from 'react'
import { getDbAlertsDashboard } from '@/services/db-control/monitor.service'
import { DbAlertsClient } from '@/components/features/db-control/DbAlertsClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Alerts & Schedules | GLIFE DB Control Plane',
  description: 'Vercel Schedules 정기 DB 점검 및 finding_fingerprint 디바운스 경보 관제',
}

export default async function DbAlertsPage() {
  const data = await getDbAlertsDashboard()
  return <DbAlertsClient data={data} />
}
