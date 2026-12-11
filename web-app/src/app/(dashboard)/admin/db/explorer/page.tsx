import * as React from 'react'
import { getDbExplorerDashboard } from '@/services/db-control/explorer.service'
import { DbExplorerClient } from '@/components/features/db-control/DbExplorerClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Table Explorer & Safe Export | Glife WMS',
  description: '도메인별 화이트리스트 읽기 전용 테이블 브라우저 및 PII 마스킹 CSV Export',
}

interface ExplorerPageProps {
  searchParams: Promise<{
    domain?: string
    table?: string
    page?: string
  }>
}

export default async function DbExplorerPage({ searchParams }: ExplorerPageProps) {
  const params = await searchParams
  const pageNum = params.page ? Number(params.page) : 1
  const data = await getDbExplorerDashboard({
    domain: params.domain,
    table: params.table,
    page: Number.isFinite(pageNum) ? pageNum : 1,
  })

  return <DbExplorerClient data={data} />
}
