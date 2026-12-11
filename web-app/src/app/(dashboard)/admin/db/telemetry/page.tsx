import * as React from 'react'
import { getDbTelemetryDashboard } from '@/services/db-control/telemetry.service'
import { DbTelemetryClient } from '@/components/features/db-control/DbTelemetryClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'DB Telemetry & Locks | Glife WMS',
  description: 'PostgreSQL 테이블 용량, 커넥션 풀, 락 경합, 마이그레이션 및 계정 잠금 모니터링',
}

export default async function DbTelemetryPage() {
  const data = await getDbTelemetryDashboard()
  return <DbTelemetryClient data={data} />
}
