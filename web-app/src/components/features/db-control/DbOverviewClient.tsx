'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  HardDrive,
  Radio,
  ShieldAlert,
  Truck,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DbControlOverviewData } from '@/services/db-control/types'

interface DbOverviewClientProps {
  data: DbControlOverviewData
}

function formatBytesMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return '이력 없음'
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return `${diffSec}초 전`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}분 전`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}시간 전`
  const diffDay = Math.floor(diffHour / 24)
  return `${diffDay}일 전`
}

export function DbOverviewClient({ data }: DbOverviewClientProps) {
  const lintSummary = data.securityLint?.summary
  const totalLintWarnings = lintSummary
    ? lintSummary.rls_disabled_count +
      lintSummary.permissive_anon_policies_count +
      lintSummary.security_definer_views_count +
      lintSummary.mutable_search_path_funcs_count +
      lintSummary.anon_executable_secdef_funcs_count
    : 0

  const allocDiag = data.allocationIntegrity
  const totalAllocIssues = allocDiag
    ? allocDiag.allocation_drift_count +
      allocDiag.orphan_allocations_count +
      allocDiag.cancelled_category_allocations_count
    : 0

  const conn = data.telemetry?.connections

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Top KPI Strip — Shared Supabase Datasource & Governance Health */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>Shared Supabase Status</span>
              <Database className="w-4 h-4 text-emerald-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold flex items-center gap-2 tabular-nums">
              <span
                className={
                  data.dbStatus === 'HEALTHY'
                    ? 'text-emerald-600'
                    : data.dbStatus === 'DEGRADED'
                      ? 'text-amber-600'
                      : 'text-rose-600'
                }
              >
                {data.dbStatus}
              </span>
              <span className="text-xs font-mono font-normal text-muted-foreground">
                {data.dbLatencyMs} ms
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground flex items-center justify-between">
            <span>Write Kill Switch: {data.writeControlEnabled ? 'ENABLED' : 'LOCKED (Read-Only)'}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>DB 용량 & 커넥션 풀</span>
              <HardDrive className="w-4 h-4 text-blue-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {data.telemetry ? formatBytesMB(data.telemetry.database_size_bytes) : 'N/A'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground flex items-center justify-between tabular-nums">
            <span>
              세션: {conn ? `${conn.total} / ${conn.max_connections}` : 'N/A'} (Active {conn?.active ?? 0})
            </span>
            <Link href="/admin/db/telemetry" className="text-primary hover:underline inline-flex items-center gap-0.5">
              상세 <ArrowRight className="w-3 h-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>재고 할당 정합성 (Glife)</span>
              <Activity className="w-4 h-4 text-indigo-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums flex items-center gap-2">
              {totalAllocIssues === 0 ? (
                <span className="text-emerald-600 flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5" /> 0건 정상
                </span>
              ) : (
                <span className="text-amber-600 flex items-center gap-1.5">
                  <AlertTriangle className="w-5 h-5" /> {totalAllocIssues}건 감지
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground flex items-center justify-between tabular-nums">
            <span>
              {allocDiag
                ? `드리프트 ${allocDiag.allocation_drift_count} · 고아 ${allocDiag.orphan_allocations_count} · 부분취소 ${allocDiag.cancelled_category_allocations_count}`
                : '진단 RPC 대기 중'}
            </span>
            <Link href="/admin/db/integrity" className="text-primary hover:underline inline-flex items-center gap-0.5 shrink-0 ml-2">
              엔진 <ArrowRight className="w-3 h-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>보안 린터 경고 (Splinter)</span>
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums flex items-center gap-2">
              <span className={totalLintWarnings === 0 ? 'text-emerald-600' : 'text-rose-600'}>
                {totalLintWarnings}건
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground flex items-center justify-between tabular-nums">
            <span>
              anon 정책 {lintSummary?.permissive_anon_policies_count ?? 0} · 뷰{' '}
              {lintSummary?.security_definer_views_count ?? 0}
            </span>
            <Link href="/admin/db/security" className="text-primary hover:underline inline-flex items-center gap-0.5">
              린터 <ArrowRight className="w-3 h-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* 2. 6+1 Concurrent App Writers Activity Matrix */}
      <Card>
        <CardHeader className="pb-3 border-b border-border/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-600" />
                Shared Supabase 동시 Writer 현황 (6+1 시스템)
              </CardTitle>
              <CardDescription className="text-xs">
                단일 Shared Supabase DB를 공유하는 각 앱의 대표 원장 활동 시각 및 최근 24시간 처리량입니다.
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-[11px] font-mono w-fit">
              스냅샷: {new Date(data.capturedAt).toLocaleTimeString()}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="text-xs">
                <TableHead>시스템</TableHead>
                <TableHead>담당 도메인</TableHead>
                <TableHead>핵심 테이블</TableHead>
                <TableHead className="text-right">24h 활동</TableHead>
                <TableHead className="text-right">누적 건수</TableHead>
                <TableHead>최근 기록</TableHead>
                <TableHead>상태</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.appWriters.map((app) => (
                <TableRow key={app.id} className="text-xs">
                  <TableCell className="font-semibold">
                    <div>{app.label}</div>
                    {app.note && (
                      <div className="text-[11px] font-normal text-muted-foreground mt-0.5">
                        {app.note}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{app.domain}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {app.primaryTables.map((tbl) => (
                        <Badge
                          key={tbl}
                          variant="outline"
                          className="font-mono text-[10px] bg-muted/40"
                        >
                          {tbl}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums font-semibold">
                    {app.eventsLast24h.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                    {app.totalRecords.toLocaleString()}
                  </TableCell>
                  <TableCell className="font-mono text-[11px] text-muted-foreground">
                    {formatRelativeTime(app.lastActivityAt)}
                  </TableCell>
                  <TableCell>
                    {app.status === 'ACTIVE' ? (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
                        ACTIVE
                      </Badge>
                    ) : app.status === 'IDLE' ? (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        IDLE
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="text-[10px] text-blue-600 border-blue-400/40 bg-blue-500/10"
                      >
                        READY
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 3. GLIFE-DISPATCH Shared Supabase Status & Recent Cross-App Audit Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3 border-b border-border/80">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Truck className="w-4 h-4 text-blue-600" />
                GLIFE-DISPATCH 이관 상태
              </CardTitle>
              <Link
                href="/admin/db/dispatch"
                className="text-xs text-primary hover:underline inline-flex items-center gap-1"
              >
                관제 <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <CardDescription className="text-xs">
              Shared Supabase 배차 원장 (`dispatch_*`) 및 외부 TLJ 읽기 전용 동기화 현황
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">등록 배차 원장 (`dispatch_loads`)</span>
              <span className="font-mono font-bold tabular-nums">
                {data.dispatchStatus.loadsCount.toLocaleString()}건
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">TLJ 마스터 승인 대기 (`PENDING`)</span>
              <Badge
                variant="outline"
                className={
                  data.dispatchStatus.pendingReviewsCount > 0
                    ? 'font-mono text-amber-600 border-amber-400'
                    : 'font-mono'
                }
              >
                {data.dispatchStatus.pendingReviewsCount}건
              </Badge>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">최근 TLJ Read-Only Sync</span>
              <span className="font-mono text-[11px]">
                {data.dispatchStatus.lastSyncRun
                  ? `${data.dispatchStatus.lastSyncRun.status} (${formatRelativeTime(data.dispatchStatus.lastSyncRun.started_at)})`
                  : '미실행 (스키마 준비 완료)'}
              </span>
            </div>
            <div className="rounded-md bg-muted/50 p-2.5 text-[11px] text-muted-foreground">
              외부 <strong>TLJ Source Sheet</strong>는 코드·스키마 레벨에서 쓰기 경로가 원천 차단되어 있으며, 신규 트럭/기사 후보만 <code>dispatch_master_reviews</code> 승인 큐로 유입됩니다.
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3 border-b border-border/80">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold">최근 크로스앱 불변 감사 로그</CardTitle>
                <CardDescription className="text-xs">
                  전 앱(`source_app`)에서 발생한 최신 보안·운영 감사 이벤트 상위 15건
                </CardDescription>
              </div>
              <Link
                href="/admin/db/security"
                className="text-xs text-primary hover:underline inline-flex items-center gap-1"
              >
                전체 탐색기 <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead>시각</TableHead>
                  <TableHead>Source App</TableHead>
                  <TableHead>행위</TableHead>
                  <TableHead>수행자</TableHead>
                  <TableHead>설명</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentAudits.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-xs text-muted-foreground">
                      기록된 감사 로그가 없습니다.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentAudits.map((log) => (
                    <TableRow key={log.id} className="text-xs">
                      <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {formatRelativeTime(log.created_at)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {log.source_app || 'GLIFE-WEB-APP'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[11px]">{log.action_type}</TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {log.actor_name || 'System'}
                      </TableCell>
                      <TableCell className="max-w-[300px] truncate" title={log.description}>
                        {log.description}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
