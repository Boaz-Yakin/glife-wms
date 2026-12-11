'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  History,
  Loader2,
  Lock,
  Play,
  Save,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  applyIntegrityRepairAction,
  previewIntegrityRepairAction,
  runIntegrityScanAction,
} from '@/app/(dashboard)/admin/db/integrity/actions'
import { StepUpMfaDialog } from './StepUpMfaDialog'
import type {
  DbIntegrityDashboardData,
  IntegrityRepairPreview,
  IntegrityRuleResult,
  IntegritySeverity,
  RepairableRuleId,
} from '@/services/db-control/types'

interface DbIntegrityClientProps {
  data: DbIntegrityDashboardData
}

function isRepairableRuleId(id: string): id is RepairableRuleId {
  return (
    id === 'ALLOC_DRIFT' ||
    id === 'ORPHAN_ALLOCATIONS' ||
    id === 'CANCELLED_CATEGORY_ALLOCATIONS'
  )
}

function severityBadgeClass(severity: IntegritySeverity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/40'
    case 'HIGH':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/40'
    case 'MEDIUM':
      return 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/40'
    default:
      return 'bg-muted text-muted-foreground'
  }
}

export function DbIntegrityClient({ data }: DbIntegrityClientProps) {
  const router = useRouter()
  const [expandedRuleId, setExpandedRuleId] = React.useState<string | null>(null)
  const [persisting, setPersisting] = React.useState(false)

  // Repair 3-Stage Dialog State
  const [activeRepairRule, setActiveRepairRule] = React.useState<IntegrityRuleResult | null>(null)
  const [previewLoading, setPreviewLoading] = React.useState(false)
  const [previewData, setPreviewData] = React.useState<IntegrityRepairPreview | null>(null)
  const [repairReason, setRepairReason] = React.useState('')
  const [applying, setApplying] = React.useState(false)
  const [stepUpOpen, setStepUpOpen] = React.useState(false)

  const rules = data.scan?.rules ?? []
  const criticalIssues = rules.filter((r) => r.severity === 'CRITICAL' && r.count > 0).length
  const highIssues = rules.filter((r) => r.severity === 'HIGH' && r.count > 0).length
  const mediumIssues = rules.filter((r) => r.severity === 'MEDIUM' && r.count > 0).length
  const healthyRules = rules.filter((r) => r.count === 0).length

  const handlePersistScan = async () => {
    setPersisting(true)
    const res = await runIntegrityScanAction(data.activeTenantId)
    setPersisting(false)
    if (!res.ok) {
      toast.error(res.error || '스냅샷 저장에 실패했습니다.')
      return
    }
    toast.success('11종 크로스앱 정합성 스냅샷이 integrity_findings에 기록되었습니다.')
    router.refresh()
  }

  const openRepairPreview = async (rule: IntegrityRuleResult) => {
    if (!isRepairableRuleId(rule.rule_id)) return
    setActiveRepairRule(rule)
    setPreviewData(null)
    setRepairReason('')
    setPreviewLoading(true)

    const res = await previewIntegrityRepairAction(rule.rule_id, data.activeTenantId)
    setPreviewLoading(false)
    if (!res.ok || !res.preview) {
      toast.error(res.error || 'Dry-Run 미리보기 조회에 실패했습니다.')
      return
    }
    setPreviewData(res.preview)
  }

  const executeApplyRepair = async () => {
    if (!activeRepairRule || !previewData || !isRepairableRuleId(activeRepairRule.rule_id)) {
      return
    }
    if (repairReason.trim().length < 5) {
      toast.error('감사 로그 기록을 위해 복구 사유를 5자 이상 입력해주세요.')
      return
    }

    setApplying(true)
    const res = await applyIntegrityRepairAction({
      ruleId: activeRepairRule.rule_id,
      tenantId: data.activeTenantId,
      targetIds: previewData.target_ids,
      snapshotHash: previewData.snapshot_hash,
      reason: repairReason.trim(),
    })
    setApplying(false)

    if (!res.ok) {
      if (res.code === 'STEP_UP_MFA_REQUIRED') {
        setStepUpOpen(true)
        return
      }
      if (res.code === 'CONFLICT_STALE_PREVIEW') {
        toast.warning('미리보기 이후 대상 데이터가 변경되었습니다. 최신 상태로 미리보기를 갱신합니다.')
        await openRepairPreview(activeRepairRule)
        return
      }
      toast.error(res.error || '복구 적용에 실패했습니다.')
      return
    }

    toast.success(
      `안전 복구 완료: ${res.applied}건 반영 및 불변 감사 로그(audit_logs) 기록 완료`
    )
    setActiveRepairRule(null)
    setPreviewData(null)
    setRepairReason('')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Tenant Scope Selector + Snapshot Persist + Kill Switch Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">대상 테넌트:</span>
          {data.tenants.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              variant={data.activeTenantId === t.id ? 'default' : 'outline'}
              onClick={() => router.push(`/admin/db/integrity?tenantId=${t.id}`)}
              className="h-7 px-2.5 text-xs"
            >
              {t.company_name} ({t.code})
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={`font-mono text-[11px] gap-1 ${
              data.writeControlEnabled
                ? 'border-amber-500/50 text-amber-600 bg-amber-500/10'
                : 'border-emerald-500/40 text-emerald-600 bg-emerald-500/10'
            }`}
          >
            <Lock className="w-3 h-3" />
            Kill Switch: {data.writeControlEnabled ? 'WRITE ENABLED' : 'READ-ONLY LOCKED'}
          </Badge>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handlePersistScan}
            disabled={persisting}
            className="h-8 text-xs gap-1.5"
          >
            {persisting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            스냅샷 저장 (`integrity_findings`)
          </Button>
        </div>
      </div>

      {/* 2. Severity KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>CRITICAL 이상 룰</span>
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            </CardDescription>
            <CardTitle className={`text-2xl font-bold tabular-nums ${criticalIssues > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              {criticalIssues}건
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground">
            재고 할당 드리프트 · 고아 할당 · 중복 인보이스
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>HIGH 이상 룰</span>
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            </CardDescription>
            <CardTitle className={`text-2xl font-bold tabular-nums ${highIssues > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {highIssues}건
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground">
            부분취소 미해제 · 예약슬롯/2단적재 · 배차 충돌
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>MEDIUM 대기/경고</span>
              <History className="w-4 h-4 text-blue-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {mediumIssues}건
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground">
            TLJ 마스터 승인 대기 · 배차 회신 지연
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>정상 통과 룰</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums text-emerald-600">
              {healthyRules} / {rules.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-[11px] text-muted-foreground font-mono">
            스캔: {data.scan ? new Date(data.scan.scanned_at).toLocaleTimeString() : '-'}
          </CardContent>
        </Card>
      </div>

      {/* 3. 11-Rule Cross-App Integrity Registry Table */}
      <Card>
        <CardHeader className="pb-3 border-b border-border/80">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Wrench className="w-4 h-4 text-indigo-600" />
            크로스앱 정합성 룰 매트릭스 (11종)
          </CardTitle>
          <CardDescription className="text-xs">
            모든 복구 가능 룰은 <strong>순수 SELECT Dry-Run Preview → snapshot_hash 검증 → Step-up MFA(15분) → FOR UPDATE NOWAIT Apply</strong> 3단계 계약을 강제합니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="text-xs">
                <TableHead className="w-8" />
                <TableHead>연동 도메인</TableHead>
                <TableHead>Rule ID / 진단 항목</TableHead>
                <TableHead>심각도</TableHead>
                <TableHead className="text-right">감지 건수</TableHead>
                <TableHead>Fingerprint</TableHead>
                <TableHead className="text-right">안전 조치</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map((rule) => {
                const isExpanded = expandedRuleId === rule.rule_id
                const hasSamples = rule.samples.length > 0
                return (
                  <React.Fragment key={rule.rule_id}>
                    <TableRow className="text-xs">
                      <TableCell>
                        {hasSamples && (
                          <button
                            type="button"
                            onClick={() => setExpandedRuleId(isExpanded ? null : rule.rule_id)}
                            className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                            aria-label="샘플 펼치기"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-[10px] whitespace-nowrap">
                          {rule.domain}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold">{rule.title}</div>
                        <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                          {rule.rule_id}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`font-mono text-[10px] ${severityBadgeClass(rule.severity)}`}>
                          {rule.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-bold">
                        {rule.count === 0 ? (
                          <span className="text-emerald-600 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 0
                          </span>
                        ) : (
                          <span className="text-rose-600">{rule.count.toLocaleString()}</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-[10px] text-muted-foreground">
                        {rule.fingerprint.slice(0, 10)}
                      </TableCell>
                      <TableCell className="text-right">
                        {rule.repairable && rule.count > 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openRepairPreview(rule)}
                            className="h-7 px-2.5 text-[11px] gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            Dry-Run 미리보기
                          </Button>
                        ) : rule.repairable ? (
                          <span className="text-[11px] text-muted-foreground">조치 불필요</span>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            Report-Only
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>

                    {isExpanded && hasSamples && (
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={7} className="p-3">
                          <div className="text-[11px] font-semibold mb-1.5 text-muted-foreground">
                            상위 감지 샘플 ({rule.samples.length}건 / 총 {rule.count}건)
                          </div>
                          <pre className="text-[11px] font-mono overflow-x-auto bg-background border rounded-md p-2.5 max-h-64">
                            {JSON.stringify(rule.samples, null, 2)}
                          </pre>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 4. Snapshot History (`integrity_findings`) */}
      <Card>
        <CardHeader className="pb-3 border-b border-border/80">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600" />
            정합성 스냅샷 추이 이력 (`integrity_findings`)
          </CardTitle>
          <CardDescription className="text-xs">
            [스냅샷 저장] 또는 안전 복구 직후 자동 기록되는 OPEN / RESOLVED 추이입니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="text-xs">
                <TableHead>감지 시각</TableHead>
                <TableHead>Rule ID</TableHead>
                <TableHead>도메인</TableHead>
                <TableHead>심각도</TableHead>
                <TableHead className="text-right">건수</TableHead>
                <TableHead>상태</TableHead>
                <TableHead>해소 시각</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.history.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-6 text-xs text-muted-foreground">
                    아직 저장된 스냅샷 이력이 없습니다. 상단 [스냅샷 저장] 버튼을 눌러 첫 기준선을 기록하세요.
                  </TableCell>
                </TableRow>
              ) : (
                data.history.map((row) => (
                  <TableRow key={row.id} className="text-xs">
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {new Date(row.detected_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono font-semibold">{row.rule_id}</TableCell>
                    <TableCell className="font-mono text-[11px]">{row.domain}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`font-mono text-[10px] ${severityBadgeClass(row.severity)}`}>
                        {row.severity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-semibold">
                      {row.finding_count.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {row.status === 'OPEN' ? (
                        <Badge variant="destructive" className="text-[10px]">
                          OPEN
                        </Badge>
                      ) : (
                        <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30 text-[10px]">
                          {row.status}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {row.resolved_at ? new Date(row.resolved_at).toLocaleString() : '-'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 5. 3-Stage Safe-Write Repair Modal (Pure SELECT Preview -> Hash-Checked Apply) */}
      <Dialog
        open={Boolean(activeRepairRule)}
        onOpenChange={(open) => {
          if (!open && !applying) {
            setActiveRepairRule(null)
            setPreviewData(null)
            setRepairReason('')
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Wrench className="w-4 h-4 text-indigo-600" />
              Safe-Write 3단계 복구: {activeRepairRule?.rule_id}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {activeRepairRule?.title} — 순수 SELECT 미리보기에서 확인된 정확한 행만 `FOR UPDATE NOWAIT` 락과 `snapshot_hash` 검증 하에 커밋합니다.
            </DialogDescription>
          </DialogHeader>

          {previewLoading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>순수 SELECT Dry-Run 미리보기 계산 중...</span>
            </div>
          ) : !previewData ? (
            <div className="py-6 text-xs text-rose-600">
              미리보기 데이터를 불러오지 못했습니다.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-md border p-2.5 bg-muted/40">
                  <div className="text-[11px] text-muted-foreground">영향 대상 행 수</div>
                  <div className="text-lg font-bold font-mono tabular-nums">
                    {previewData.count.toLocaleString()}건
                  </div>
                </div>
                <div className="rounded-md border p-2.5 bg-muted/40">
                  <div className="text-[11px] text-muted-foreground">ABA 방지 Snapshot Hash</div>
                  <div className="text-xs font-mono font-semibold break-all mt-1">
                    {previewData.snapshot_hash}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold mb-1.5">변경 예정 Diff 미리보기 (Dry-Run)</div>
                <pre className="text-[11px] font-mono overflow-x-auto bg-muted/30 border rounded-md p-3 max-h-60">
                  {JSON.stringify(previewData.diff, null, 2)}
                </pre>
              </div>

              {!data.writeControlEnabled && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  <strong>Kill Switch 보호 모드:</strong> 현재 서버 환경변수 <code>DB_CONTROL_WRITE_ENABLED</code>가 <code>true</code>가 아니므로 실제 복구(Apply)는 차단됩니다. Dry-Run 미리보기 검증 후 쓰기를 허용하려면 Vercel/서버 환경변수에 <code>DB_CONTROL_WRITE_ENABLED=true</code>를 설정하세요.
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="repair-reason" className="text-xs">
                  감사 사유 입력 (필수, 5자 이상 — `audit_logs` 불변 기록)
                </Label>
                <Input
                  id="repair-reason"
                  value={repairReason}
                  onChange={(e) => setRepairReason(e.target.value)}
                  placeholder="예: 12/11 주문 부분취소 후 잔존 할당 정리"
                  className="text-xs h-9"
                  disabled={!data.writeControlEnabled || applying}
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveRepairRule(null)}
                  disabled={applying}
                  className="text-xs"
                >
                  닫기
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={executeApplyRepair}
                  disabled={
                    !data.writeControlEnabled ||
                    applying ||
                    previewData.count === 0 ||
                    repairReason.trim().length < 5
                  }
                  className="text-xs gap-1.5"
                >
                  {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  안전 복구 실행 (Apply · Step-up MFA)
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Inline Step-up MFA Modal */}
      <StepUpMfaDialog
        open={stepUpOpen}
        onOpenChange={setStepUpOpen}
        onVerified={() => {
          void executeApplyRepair()
        }}
      />
    </div>
  )
}
