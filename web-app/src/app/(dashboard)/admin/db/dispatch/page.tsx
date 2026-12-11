import * as React from 'react'
import { getDbDispatchDashboard } from '@/services/db-control/dispatch-control.service'
import { DbDispatchClient } from '@/components/features/db-control/DbDispatchClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'GLIFE-DISPATCH Control | Glife WMS',
  description: 'Shared Supabase 배차 원장 및 TLJ Read-Only 마스터 승인 관제',
}

export default async function DbDispatchPage() {
  const data = await getDbDispatchDashboard()
  return <DbDispatchClient data={data} />
}
