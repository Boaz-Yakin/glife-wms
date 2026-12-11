import * as React from 'react'
import { getDbIntegrityDashboard } from '@/services/db-control/integrity.service'
import { DbIntegrityClient } from '@/components/features/db-control/DbIntegrityClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Cross-App Integrity Engine | Glife WMS',
  description: '11종 크로스앱 정합성 진단, 스냅샷 추이 및 Safe-Write 3단계 안전 복구',
}

interface IntegrityPageProps {
  searchParams: Promise<{
    tenantId?: string
  }>
}

export default async function DbIntegrityPage({ searchParams }: IntegrityPageProps) {
  const params = await searchParams
  const data = await getDbIntegrityDashboard(params.tenantId)
  return <DbIntegrityClient data={data} />
}
