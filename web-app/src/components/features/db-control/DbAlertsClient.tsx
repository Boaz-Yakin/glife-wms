'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  AlertTriangle,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Fingerprint,
  Play,
  ShieldAlert,
  Webhook,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { triggerManualDbMonitorAction } from '@/app/(dashboard)/admin/db/alerts/actions'
import type { DbAlertsDashboardData } from '@/services/db-control/types'

interface DbAlertsClientProps {
  data: DbAlertsDashboardData
}

type DeliveryFilter = 'ALL' | 'SENT' | 'SUPPRESSED_DEBOUNCE' | 'SKIPPED_NO_CHANNEL' | 'FAILED'

function formatDateTime(iso: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

function RunStatusBadge({ status }: { status: string }) {
  if (status === 'SUCCESS') {
    return (
      <Badge
        variant="outline"
        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] gap-1"
      >
        <CheckCircle2 className="w-3 h-3" />
        SUCCESS
      </Badge>
    )
  }
  if (status === 'DEGRADED') {
    return (
      <Badge
        variant="outline"
        className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[11px] gap-1"
      >
        <AlertTriangle className="w-3 h-3" />
        DEGRADED
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-400 text-[11px] gap-1"
    >
      <XCircle className="w-3 h-3" />
      {status}
    </Badge>
  )
}

function SeverityBadge({ severity }: { severity: string }) {
  if (severity === 'CRITICAL') {
    return (
      <Badge className="bg-red-600 hover:bg-red-600 text-white text-[10px] font-mono">
        CRITICAL
      </Badge>
    )
  }
  if (severity === 'HIGH') {
    return (
      <Badge className="bg-amber-600 hover:bg-amber-600 text-white text-[10px] font-mono">
        HIGH
      </Badge>
    )
  }
  return (
    <Badge variant="secondary" className="text-[10px] font-mono">
      {severity}
    </Badge>
  )
}

function DeliveryStatusBadge({ status, httpStatus }: { status: string; httpStatus: number | null }) {
  if (status === 'SENT') {
    return (
      <Badge
        variant="outline"
        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-mono"
      >
        SENT{httpStatus ? ` (${httpStatus})` : ''}
      </Badge>
    )
  }
  if (status === 'SUPPRESSED_DEBOUNCE') {
    return (
      <Badge
        variant="outline"
        className="border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400 text-[10px] font-mono"
      >
        SUPPRESSED
      </Badge>
    )
  }
  if (status === 'SKIPPED_NO_CHANNEL') {
    return (
      <Badge
        variant="outline"
        className="border-slate-500/40 bg-slate-500/10 text-slate-600 dark:text-slate-300 text-[10px] font-mono"
      >
        IN-APP ONLY
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-400 text-[10px] font-mono"
    >
      FAILED{httpStatus ? ` (${httpStatus})` : ''}
    </Badge>
  )
}

export function DbAlertsClient({ data }: DbAlertsClientProps) {
  const router = useRouter()
  const [isRunning, startRunning] = React.useTransition()
  const [filter, setFilter] = React.useState<DeliveryFilter>('ALL')

  const filteredDeliveries = React.useMemo(() => {
    if (filter === 'ALL') return data.deliveries
    return data.deliveries.filter((row) => row.delivery_status === filter)
  }, [data.deliveries, filter])

  const handleRunManualMonitor = () => {
    startRunning(async () => {
      const res = await triggerManualDbMonitorAction()
      if (!res.ok || !res.outcome) {
        toast.error(res.error || '자동 점검 실행에 실패했습니다.')
        return
      }
      const o = res.outcome
      toast.success(
        `DB 점검 완료 (${o.status}) — 지연 ${o.dbLatencyMs}ms, Critical ${o.criticalIntegrityCount}건, High ${o.highIntegrityCount}건, 발송 ${o.alertsDispatched} / 억제 ${o.alertsSuppressed}`
      )
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      {/* KPI & Configuration Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Clock className="w-3.5 h-3.5 text-primary" />
              Vercel Schedule (Private)
            </CardDescription>
            <CardTitle className="text-base font-mono">{data.scheduleCron}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-1">
            <div>
              Job: <span className="font-mono text-foreground">{data.scheduleName}</span>
            </div>
            <div>
              TZ: <span className="font-mono">{data.scheduleTimezone}</span> · 6시간 주기
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Webhook className="w-3.5 h-3.5 text-primary" />
              외부 경보 Webhook 채널
            </CardDescription>
            <CardTitle className="text-base flex items-center gap-2">
              {data.webhookConfigured ? (
                <span className="text-emerald-600 dark:text-emerald-400">HTTPS 활성</span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">인앱 전용 (미설정)</span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-1">
            <div>
              HMAC 서명:{' '}
              <span className="font-mono text-foreground">
                {data.webhookSigningConfigured ? 'ON (SHA-256)' : 'OPTIONAL'}
              </span>
            </div>
            <div>Slack · Discord · JSON 호환</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Fingerprint className="w-3.5 h-3.5 text-primary" />
              Fingerprint 디바운스
            </CardDescription>
            <CardTitle className="text-base font-mono">
              {data.debounceMinutes}분 ({Math.round((data.debounceMinutes / 60) * 10) / 10}h)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            동일 <span className="font-mono">(alert_key, fingerprint)</span> 중복 발송 억제 · 신규 변경 시 즉시 발송
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <BellRing className="w-3.5 h-3.5 text-primary" />
              최근 24시간 점검 / 경보
            </CardDescription>
            <CardTitle className="text-base font-mono">
              {data.stats.runsLast24h}회 실행
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground flex flex-wrap gap-2">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              발송 {data.stats.sentLast24h}
            </span>
            <span>·</span>
            <span className="text-blue-600 dark:text-blue-400 font-medium">
              억제 {data.stats.suppressedLast24h}
            </span>
            <span>·</span>
            <span className={data.stats.failedLast24h > 0 ? 'text-red-600 font-semibold' : ''}>
              실패 {data.stats.failedLast24h}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Action Bar & Optional Webhook Setup Notice */}
      <Card className="border-border/80">
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-primary" />
              정기 자동 점검 & 온디맨드 프로브
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Vercel Schedules 프라이빗 함수(<code className="font-mono">/api/schedules/db-monitor</code>)가 6시간마다 텔레메트리·락·보안린트·11종 교차-앱 정합성을 스캔하고 이상을 영속화합니다.
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleRunManualMonitor}
            disabled={isRunning}
            className="gap-1.5 shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            {isRunning ? '전체 점검 실행 중...' : '즉시 자동 점검 실행'}
          </Button>
        </CardHeader>

        {!data.webhookConfigured && (
          <CardContent className="pt-0">
            <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <BellOff className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium">
                  외부 경보 웹훅이 아직 설정되지 않아 인앱 콘솔에만 기록됩니다.
                </p>
                <p className="text-muted-foreground">
                  Slack / Discord / Opsgenie 알림을 활성화하려면 Vercel 프로젝트 환경변수에{' '}
                  <code className="font-mono text-foreground">DB_CONTROL_ALERT_WEBHOOK_URL</code> (HTTPS), 선택적{' '}
                  <code className="font-mono text-foreground">DB_CONTROL_ALERT_WEBHOOK_SECRET</code>,{' '}
                  <code className="font-mono text-foreground">DB_ALERT_DEBOUNCE_MINUTES</code>를 설정하세요.
                </p>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Monitor Runs History */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">자동 점검 실행 이력 (`db_monitor_runs`)</CardTitle>
              <CardDescription className="text-xs">
                최근 20건 · <code className="font-mono">execution_id</code> 기반 멱등성 보장
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-[11px]">
              {data.runs.length} runs
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {data.runs.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-md">
              아직 기록된 자동 점검 실행 이력이 없습니다. 상단의 &ldquo;즉시 자동 점검 실행&rdquo; 버튼으로 첫 스냅샷을 수집하세요.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">실행 시각</th>
                    <th className="py-2 pr-3 font-medium">트리거</th>
                    <th className="py-2 pr-3 font-medium">상태</th>
                    <th className="py-2 pr-3 font-medium text-right">지연(ms)</th>
                    <th className="py-2 pr-3 font-medium text-right">커넥션</th>
                    <th className="py-2 pr-3 font-medium text-right">락</th>
                    <th className="py-2 pr-3 font-medium text-right">린트</th>
                    <th className="py-2 pr-3 font-medium text-right">정합성 (C/H)</th>
                    <th className="py-2 pr-3 font-medium text-right">알림 (발송/억제)</th>
                    <th className="py-2 font-medium">Execution ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.runs.map((run) => (
                    <tr key={run.id} className="hover:bg-muted/30">
                      <td className="py-2 pr-3 whitespace-nowrap font-mono text-[11px]">
                        {formatDateTime(run.started_at)}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <Badge variant="secondary" className="text-[10px] font-mono">
                          {run.trigger_source}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <RunStatusBadge status={run.status} />
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {run.db_latency_ms ?? '-'}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {run.connections_used_pct !== null ? `${run.connections_used_pct}%` : '-'}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {run.active_locks_count}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {run.lint_warnings_count}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        <span className={run.critical_integrity_count > 0 ? 'text-red-600 font-semibold' : ''}>
                          {run.critical_integrity_count}
                        </span>
                        <span className="text-muted-foreground"> / </span>
                        <span className={run.high_integrity_count > 0 ? 'text-amber-600 font-semibold' : ''}>
                          {run.high_integrity_count}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {run.alerts_dispatched}
                        </span>
                        <span className="text-muted-foreground"> / </span>
                        <span className="text-blue-600 dark:text-blue-400">
                          {run.alerts_suppressed}
                        </span>
                      </td>
                      <td
                        className="py-2 font-mono text-[11px] text-muted-foreground max-w-[160px] truncate"
                        title={run.error_message || run.execution_id}
                      >
                        {run.error_message ? (
                          <span className="text-red-600">{run.error_message}</span>
                        ) : (
                          run.execution_id
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Alert Deliveries & Debounce History */}
      <Card>
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">경보 발송 및 중복 억제 이력 (`db_alert_deliveries`)</CardTitle>
            <CardDescription className="text-xs">
              최근 50건 · 동일 <code className="font-mono">finding_fingerprint</code> 기반 디바운스 추적
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'ALL', label: '전체' },
                { id: 'SENT', label: '발송됨' },
                { id: 'SUPPRESSED_DEBOUNCE', label: '억제됨' },
                { id: 'SKIPPED_NO_CHANNEL', label: '인앱 전용' },
                { id: 'FAILED', label: '실패' },
              ] as const
            ).map((opt) => (
              <Button
                key={opt.id}
                type="button"
                variant={filter === opt.id ? 'default' : 'outline'}
                size="sm"
                className="h-7 px-2.5 text-[11px]"
                onClick={() => setFilter(opt.id)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {filteredDeliveries.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-md">
              해당 조건의 경보 이력이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">시각</th>
                    <th className="py-2 pr-3 font-medium">심각도</th>
                    <th className="py-2 pr-3 font-medium">경보 키 / 내용</th>
                    <th className="py-2 pr-3 font-medium">Fingerprint</th>
                    <th className="py-2 pr-3 font-medium">채널</th>
                    <th className="py-2 pr-3 font-medium">전송 상태</th>
                    <th className="py-2 font-medium">비고</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredDeliveries.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/30">
                      <td className="py-2 pr-3 whitespace-nowrap font-mono text-[11px]">
                        {formatDateTime(row.sent_at)}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <SeverityBadge severity={row.severity} />
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-foreground">{row.title}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                          {row.alert_key}
                        </div>
                      </td>
                      <td
                        className="py-2 pr-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap"
                        title={row.finding_fingerprint}
                      >
                        {row.finding_fingerprint.slice(0, 12)}…
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap font-mono text-[11px]">
                        {row.channel}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <DeliveryStatusBadge
                          status={row.delivery_status}
                          httpStatus={row.http_status}
                        />
                      </td>
                      <td className="py-2 text-[11px] text-muted-foreground max-w-[220px] truncate" title={row.error_message || ''}>
                        {row.error_message || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
