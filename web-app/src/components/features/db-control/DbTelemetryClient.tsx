'use client'

import * as React from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  GitBranch,
  HardDrive,
  Lock,
  Search,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DbTelemetryDashboardData } from '@/services/db-control/types'

interface DbTelemetryClientProps {
  data: DbTelemetryDashboardData
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

export function DbTelemetryClient({ data }: DbTelemetryClientProps) {
  const [tableFilter, setTableFilter] = React.useState('')

  const conn = data.telemetry?.connections
  const connPct =
    conn && conn.max_connections > 0
      ? Math.round((conn.total / conn.max_connections) * 100)
      : 0

  const filteredTables = React.useMemo(() => {
    const tables = data.telemetry?.tables ?? []
    const q = tableFilter.trim().toLowerCase()
    if (!q) return tables
    return tables.filter((t) => t.table_name.toLowerCase().includes(q))
  }, [data.telemetry, tableFilter])

  const activeLockedCount = data.lockouts.filter((l) => l.is_currently_locked).length

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Connection Pool & Resource KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>총 데이터베이스 크기</span>
              <HardDrive className="w-4 h-4 text-blue-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {data.telemetry ? formatBytes(data.telemetry.database_size_bytes) : 'N/A'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            모니터링 테이블: {data.telemetry?.tables.length ?? 0}개 · 응답 {data.dbLatencyMs} ms
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>커넥션 풀 점유율</span>
              <Activity className="w-4 h-4 text-emerald-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums flex items-center gap-2">
              <span className={connPct >= 80 ? 'text-rose-600' : connPct >= 60 ? 'text-amber-600' : ''}>
                {conn ? `${conn.total} / ${conn.max_connections}` : 'N/A'}
              </span>
              <span className="text-xs font-mono font-normal text-muted-foreground">
                ({connPct}%)
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            Active {conn?.active ?? 0} · Idle {conn?.idle ?? 0} · Idle-in-Tx {conn?.idle_in_transaction ?? 0}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>락 경합 · 장기 쿼리 (&gt;3s)</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              <span className={data.activeLocks.length > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                {data.activeLocks.length}건
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            Idle-in-Tx 30초 초과: {conn?.idle_in_tx_over_30s ?? 0}건
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>계정 잠금 (PIN / 작업자)</span>
              <Lock className="w-4 h-4 text-rose-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              <span className={activeLockedCount > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                {activeLockedCount}건 잠금
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            실패 누적 이력 총 {data.lockouts.length}건 (Mobile + WMS-G)
          </CardContent>
        </Card>
      </div>

      {/* 2. Active Locks & Long-Running Queries (PII Masked) */}
      <Card>
        <CardHeader className="pb-3 border-b border-border/80">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            실시간 락 경합 및 장기 실행 쿼리 (PII 마스킹)
          </CardTitle>
          <CardDescription className="text-xs">
            3초 이상 실행 중인 쿼리, 15초 이상 미커밋(`idle in transaction`) 세션 및 블로킹 PID를 표시합니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="text-xs">
                <TableHead>PID</TableHead>
                <TableHead>상태</TableHead>
                <TableHead>Blocking PIDs</TableHead>
                <TableHead className="text-right">지속시간</TableHead>
                <TableHead>Wait Event</TableHead>
                <TableHead>Sanitized Query</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.activeLocks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-xs text-emerald-600">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      현재 감지된 락 경합 또는 장기 실행 쿼리가 없습니다.
                    </span>
                  </TableCell>
                </TableRow>
              ) : (
                data.activeLocks.map((lock) => (
                  <TableRow key={lock.pid} className="text-xs">
                    <TableCell className="font-mono font-semibold tabular-nums">{lock.pid}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {lock.state || 'unknown'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-rose-600">
                      {lock.blocking_pids.length > 0 ? lock.blocking_pids.join(', ') : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {(lock.duration_ms / 1000).toFixed(1)}s
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {lock.wait_event_type ? `${lock.wait_event_type}:${lock.wait_event}` : '-'}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] max-w-[380px] truncate" title={lock.sanitized_query}>
                      {lock.sanitized_query}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 3. Public Table Storage & Vacuum Health */}
      <Card>
        <CardHeader className="pb-3 border-b border-border/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold">테이블 용량 · Row · Vacuum 상태 (상위 40)</CardTitle>
              <CardDescription className="text-xs">
                `pg_stat_user_tables` 및 `pg_total_relation_size` 기준 실시간 테이블 스토리지 현황
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                value={tableFilter}
                onChange={(e) => setTableFilter(e.target.value)}
                placeholder="테이블명 검색..."
                className="pl-8 h-8 text-xs font-mono"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="text-xs">
                <TableHead>테이블명</TableHead>
                <TableHead className="text-right">Live Rows</TableHead>
                <TableHead className="text-right">Dead Rows</TableHead>
                <TableHead className="text-right">Dead %</TableHead>
                <TableHead className="text-right">Table Size</TableHead>
                <TableHead className="text-right">Index Size</TableHead>
                <TableHead className="text-right">Total Size</TableHead>
                <TableHead>Last Autovacuum</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTables.map((t) => {
                const denom = t.live_rows + t.dead_rows
                const deadPct = denom > 0 ? Math.round((t.dead_rows / denom) * 100) : 0
                return (
                  <TableRow key={t.table_name} className="text-xs">
                    <TableCell className="font-mono font-semibold">{t.table_name}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {t.live_rows.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                      {t.dead_rows.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      <span className={deadPct >= 20 ? 'text-amber-600 font-bold' : 'text-muted-foreground'}>
                        {deadPct}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                      {formatBytes(t.table_bytes)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                      {formatBytes(t.index_bytes)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      {formatBytes(t.total_bytes)}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {t.last_autovacuum ? new Date(t.last_autovacuum).toLocaleString() : '-'}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 4. Applied Migrations + Cutover Status & Auth Lockouts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3 border-b border-border/80">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-indigo-600" />
              마이그레이션 적용 이력 & 컷오버 대기
            </CardTitle>
            <CardDescription className="text-xs">
              원격 `supabase_migrations.schema_migrations` 최근 적용 버전 (상위 20)
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-3">
            {data.pendingCutoverMigration ? (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-1">
                <div className="font-semibold text-amber-800 dark:text-amber-300">
                  ⏳ 컷오버 대기 마이그레이션 1건
                </div>
                <div className="font-mono text-[11px] break-all">
                  {data.pendingCutoverMigration.filename}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {data.pendingCutoverMigration.reason}
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Phase 0 Strict RLS 컷오버 완료 — 대기 중인 마이그레이션이 없습니다.
                </span>
              </div>
            )}

            <div className="max-h-72 overflow-y-auto border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead>Version</TableHead>
                    <TableHead>Name</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data.telemetry?.recent_migrations ?? []).map((m) => (
                    <TableRow key={m.version} className="text-xs">
                      <TableCell className="font-mono font-semibold tabular-nums">{m.version}</TableCell>
                      <TableCell className="font-mono text-[11px] text-muted-foreground">
                        {m.name || '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3 border-b border-border/80">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-rose-600" />
              인증 실패 · 계정 잠금 모니터링
            </CardTitle>
            <CardDescription className="text-xs">
              `auth_login_attempts` (Mobile-App) 및 `operator_login_attempts` (WMS-G PIN) 실패 이력
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead>구분</TableHead>
                  <TableHead>식별자</TableHead>
                  <TableHead className="text-right">실패 횟수</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>최근 시각</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.lockouts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-xs text-muted-foreground">
                      기록된 로그인 실패 또는 잠금 계정이 없습니다.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.lockouts.map((row) => (
                    <TableRow key={`${row.source}:${row.identifier}`} className="text-xs">
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {row.source}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[11px]">{row.identifier}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold">
                        {row.failed_count}회
                      </TableCell>
                      <TableCell>
                        {row.is_currently_locked ? (
                          <Badge variant="destructive" className="text-[10px]">
                            LOCKED
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            UNLOCKED
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-muted-foreground">
                        {new Date(row.updated_at).toLocaleString()}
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
