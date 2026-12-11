import * as React from 'react'
import { getDbSecurityDashboard } from '@/services/db-control/security.service'
import { DbSecurityClient } from '@/components/features/db-control/DbSecurityClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Security Lint & Cross-App Audit | Glife WMS',
  description: '내장 Splinter 보안 린터, 크로스앱 불변 감사 로그, API 키·웹훅 거버넌스',
}

interface SecurityPageProps {
  searchParams: Promise<{
    sourceApp?: string
    search?: string
  }>
}

export default async function DbSecurityPage({ searchParams }: SecurityPageProps) {
  const params = await searchParams
  const data = await getDbSecurityDashboard({
    sourceApp: params.sourceApp,
    search: params.search,
    limit: 60,
  })

  return (
    <DbSecurityClient
      data={data}
      initialSourceApp={params.sourceApp || 'ALL'}
      initialSearch={params.search || ''}
    />
  )
}
