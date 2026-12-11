import * as React from 'react'
import { getDbControlOverview } from '@/services/db-control/overview.service'
import { DbOverviewClient } from '@/components/features/db-control/DbOverviewClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'DB Control Overview | Glife WMS',
  description: 'Shared Supabase 통합 DB 관제 대시보드 (Read-Only)',
}

export default async function DbControlOverviewPage() {
  const data = await getDbControlOverview()
  return <DbOverviewClient data={data} />
}
