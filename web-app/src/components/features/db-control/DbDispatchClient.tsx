'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  Lock,
  ShieldCheck,
  Truck,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
import { reviewDispatchMasterAction } from '@/app/(dashboard)/admin/db/dispatch/actions'
import { StepUpMfaDialog } from './StepUpMfaDialog'
import type {
  DbDispatchDashboardData,
  DispatchMasterReviewRow,
} from '@/services/db-control/types'

interface DbDispatchClientProps {
  data: DbDispatchDashboardData
}

interface PendingDecisionState {
  review: DispatchMasterReviewRow
  decision: 'APPROVED' | 'REJECTED'
}

export function DbDispatchClient({ data }: DbDispatchClientProps) {
  const router = useRouter()
  const [pendingDecision, setPendingDecision] = React.useState<PendingDecisionState | null>(null)
  const [decisionNotes, setDecisionNotes] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [stepUpOpen, setStepUpOpen] = React.useState(false)

  const executeReviewDecision = async () => {
    if (!pendingDecision) return
    setSubmitting(true)
    const res = await reviewDispatchMasterAction({
      reviewId: pendingDecision.review.id,
      decision: pendingDecision.decision,
      notes: decisionNotes.trim() || undefined,
    })
    setSubmitting(false)

    if (!res.ok) {
      if (res.code === 'STEP_UP_MFA_REQUIRED') {
        setStepUpOpen(true)
        return
      }
      toast.error(res.error || '처리에 실패했습니다.')
      return
    }

    toast.success(
      pendingDecision.decision === 'APPROVED'
        ? `승인 완료 (${res.generatedCode || pendingDecision.review.candidate_name}) — 내부 마스터 반영 및 감사 로그 기록됨`
        : `반려 완료 (${pendingDecision.review.candidate_name}) — 감사 로그 기록됨`
    )
    setPendingDecision(null)
    setDecisionNotes('')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 1. TLJ Read-Only Boundary Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-blue-500/30 bg-blue-500/5 p-3.5 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-foreground">
              TLJ Source Read-Only 경계 보장 · Shared Supabase 단일 원장
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              외부 TLJ 시트에 쓰는 코드 경로는 전혀 존재하지 않으며, 신규 차량/기사 후보만 <code>dispatch_master_reviews</code> 승인 큐를 거쳐 내부 <code>dispatch_vehicles</code>/<code>dispatch_drivers</code>로 승격됩니다.
            </div>
          </div>
        </div>
        <Badge
          variant="outline"
          className={`font-mono text-[11px] gap-1 shrink-0 w-fit ${
            data.writeControlEnabled
              ? 'border-amber-500/50 text-amber-600 bg-amber-500/10'
              : 'border-emerald-500/40 text-emerald-600 bg-emerald-500/10'
          }`}
        >
          <Lock className="w-3 h-3" />
          Kill Switch: {data.writeControlEnabled ? 'WRITE ENABLED' : 'READ-ONLY LOCKED'}
        </Badge>
      </div>

      {/* 2. Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>TLJ 승인 대기</span>
              <ClipboardCheck className="w-4 h-4 text-amber-600" />
            </CardDescription>
            <CardTitle
              className={`text-2xl font-bold tabular-nums ${
                data.summary.pendingReviews > 0 ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              {data.summary.pendingReviews}건
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>등록 배차 원장</span>
              <Truck className="w-4 h-4 text-blue-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {data.summary.totalLoads}건
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>검토/변경 요청 배차</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </CardDescription>
            <CardTitle
              className={`text-2xl font-bold tabular-nums ${
                data.summary.reviewRequiredLoads > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {data.summary.reviewRequiredLoads}건
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>활성 차량 마스터</span>
              <Truck className="w-4 h-4 text-indigo-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {data.summary.activeVehicles}대
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>활성 기사 마스터</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">
              {data.summary.activeDrivers}명
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* 3. Main Governance Tabs */}
      <Tabs defaultValue="reviews" className="space-y-4">
        <TabsList>
          <TabsTrigger value="reviews" className="text-xs">
            TLJ 마스터 승인 큐 ({data.reviews.length})
          </TabsTrigger>
          <TabsTrigger value="loads" className="text-xs">
            배차 원장 ({data.loads.length})
          </TabsTrigger>
          <TabsTrigger value="masters" className="text-xs">
            차량·기사 마스터 ({data.vehicles.length + data.drivers.length})
          </TabsTrigger>
          <TabsTrigger value="audit" className="text-xs">
            TLJ 동기화 & 감사 로그
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: TLJ Master Review Approval Queue */}
        <TabsContent value="reviews">
          <Card>
            <CardHeader className="pb-3 border-b border-border/80">
              <CardTitle className="text-base font-bold">
                TLJ Read-Only 신규 차량/기사 승인 큐 (`dispatch_master_reviews`)
              </CardTitle>
              <CardDescription className="text-xs">
                승인/반려는 `approve_dispatch_master_review()` (`FOR UPDATE NOWAIT` + Step-up MFA)로 내부 테이블에만 원자적 반영됩니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead>유형</TableHead>
                    <TableHead>후보 명칭</TableHead>
                    <TableHead>출처</TableHead>
                    <TableHead>감지 일시</TableHead>
                    <TableHead>상태</TableHead>
                    <TableHead>비고</TableHead>
                    <TableHead className="text-right">관리자 검토</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.reviews.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                        등록된 TLJ 마스터 승인 요청이 없습니다.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.reviews.map((rev) => (
                      <TableRow key={rev.id} className="text-xs">
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {rev.entity_type}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-semibold">{rev.candidate_name}</TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {rev.source_ref}
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {new Date(rev.detected_at).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          {rev.status === 'PENDING' ? (
                            <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30 text-[10px]">
                              PENDING
                            </Badge>
                          ) : rev.status === 'APPROVED' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30 text-[10px]">
                              APPROVED
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-rose-600 border-rose-400">
                              REJECTED
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground max-w-[200px] truncate">
                          {rev.notes || '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {rev.status === 'PENDING' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setDecisionNotes('')
                                  setPendingDecision({ review: rev, decision: 'APPROVED' })
                                }}
                                className="h-7 px-2 text-[11px] gap-1 text-emerald-700 border-emerald-500/40 hover:bg-emerald-500/10"
                              >
                                <Check className="w-3 h-3" /> 승인
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setDecisionNotes('')
                                  setPendingDecision({ review: rev, decision: 'REJECTED' })
                                }}
                                className="h-7 px-2 text-[11px] gap-1 text-rose-600 border-rose-500/40 hover:bg-rose-500/10"
                              >
                                <X className="w-3 h-3" /> 반려
                              </Button>
                            </div>
                          ) : (
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {rev.reviewed_at ? new Date(rev.reviewed_at).toLocaleDateString() : '-'}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Dispatch Loads Ledger */}
        <TabsContent value="loads">
          <Card>
            <CardHeader className="pb-3 border-b border-border/80">
              <CardTitle className="text-base font-bold">주간 배차 원장 (`dispatch_loads`)</CardTitle>
              <CardDescription className="text-xs">
                WMS 주문(`order_id`)과 연계 가능한 Shared Supabase 배차 테이블입니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead>Load Code</TableHead>
                    <TableHead>배차일</TableHead>
                    <TableHead>차량 / 기사</TableHead>
                    <TableHead>노선 (Route)</TableHead>
                    <TableHead>연계 주문</TableHead>
                    <TableHead>상태</TableHead>
                    <TableHead>중복 승인</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.loads.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                        Shared Supabase에 등록된 배차 원장이 아직 없습니다.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.loads.map((load) => (
                      <TableRow key={load.id} className="text-xs">
                        <TableCell className="font-mono font-semibold">{load.load_code}</TableCell>
                        <TableCell className="font-mono tabular-nums">{load.dispatch_date}</TableCell>
                        <TableCell>
                          <div className="font-medium">{load.vehicle_name || '-'}</div>
                          <div className="text-[11px] text-muted-foreground">{load.driver_name || '-'}</div>
                        </TableCell>
                        <TableCell className="max-w-[240px] truncate" title={load.route}>
                          {load.route}
                        </TableCell>
                        <TableCell className="font-mono text-[11px]">
                          {load.order_no ? (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {load.order_no}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {load.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {load.conflict_overridden ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] border-amber-400 text-amber-600"
                              title={load.conflict_reason || ''}
                            >
                              OVERRIDE
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Vehicles & Drivers Masters */}
        <TabsContent value="masters">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3 border-b border-border/80">
                <CardTitle className="text-sm font-bold">차량 마스터 (`dispatch_vehicles`)</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="text-xs">
                      <TableHead>Code</TableHead>
                      <TableHead>차량명</TableHead>
                      <TableHead>출처</TableHead>
                      <TableHead>상태</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.vehicles.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-xs text-muted-foreground">
                          등록된 차량이 없습니다.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.vehicles.map((v) => (
                        <TableRow key={v.id} className="text-xs">
                          <TableCell className="font-mono text-[11px]">{v.truck_code}</TableCell>
                          <TableCell className="font-semibold">{v.display_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {v.source_origin}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {v.is_active ? (
                              <Badge className="bg-emerald-500/15 text-emerald-700 text-[10px]">ACTIVE</Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">INACTIVE</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3 border-b border-border/80">
                <CardTitle className="text-sm font-bold">기사 마스터 (`dispatch_drivers`)</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="text-xs">
                      <TableHead>Code</TableHead>
                      <TableHead>기사명</TableHead>
                      <TableHead>출처</TableHead>
                      <TableHead>상태</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.drivers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-xs text-muted-foreground">
                          등록된 기사가 없습니다.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.drivers.map((d) => (
                        <TableRow key={d.id} className="text-xs">
                          <TableCell className="font-mono text-[11px]">{d.driver_code}</TableCell>
                          <TableCell className="font-semibold">{d.display_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {d.source_origin}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {d.is_active ? (
                              <Badge className="bg-emerald-500/15 text-emerald-700 text-[10px]">ACTIVE</Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">INACTIVE</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 4: TLJ Sync Runs & Immutable Dispatch Audit */}
        <TabsContent value="audit">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3 border-b border-border/80">
                <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  TLJ Read-Only 동기화 이력 (`dispatch_tlj_sync_runs`)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="text-xs">
                      <TableHead>시작 시각</TableHead>
                      <TableHead>상태</TableHead>
                      <TableHead className="text-right">스캔 행</TableHead>
                      <TableHead className="text-right">신규 후보</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.syncRuns.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-xs text-muted-foreground">
                          동기화 실행 이력이 없습니다.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.syncRuns.map((run) => (
                        <TableRow key={run.id} className="text-xs">
                          <TableCell className="font-mono text-[11px]">
                            {new Date(run.started_at).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {run.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">
                            {run.rows_scanned}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-semibold">
                            +{run.new_candidates_added}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3 border-b border-border/80">
                <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                  <History className="w-4 h-4 text-blue-600" />
                  배차 불변 감사 로그 (`dispatch_audit_logs`)
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="text-xs">
                      <TableHead>일시</TableHead>
                      <TableHead>행위</TableHead>
                      <TableHead>상세</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.auditLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-6 text-xs text-muted-foreground">
                          배차 감사 로그가 없습니다.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.auditLogs.map((log) => (
                        <TableRow key={log.id} className="text-xs">
                          <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                            {new Date(log.created_at).toLocaleString()}
                          </TableCell>
                          <TableCell className="font-mono text-[11px] font-semibold">
                            {log.action}
                          </TableCell>
                          <TableCell className="max-w-[260px] truncate" title={log.detail || ''}>
                            {log.detail || '-'}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Approve / Reject Confirmation Dialog */}
      <Dialog
        open={Boolean(pendingDecision)}
        onOpenChange={(open) => {
          if (!open && !submitting) {
            setPendingDecision(null)
            setDecisionNotes('')
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              TLJ 마스터 후보 {pendingDecision?.decision === 'APPROVED' ? '승인' : '반려'} 확인
            </DialogTitle>
            <DialogDescription className="text-xs">
              {pendingDecision?.review.entity_type}: <strong>{pendingDecision?.review.candidate_name}</strong> — 내부 Shared Supabase 테이블에만 반영되며 외부 TLJ 시트는 절대 수정되지 않습니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {!data.writeControlEnabled && (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <strong>Kill Switch 보호 모드:</strong> 현재 <code>DB_CONTROL_WRITE_ENABLED=true</code>가 설정되지 않아 승인/반려 커밋이 차단됩니다.
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="review-notes" className="text-xs">
                검토 메모 (선택)
              </Label>
              <Input
                id="review-notes"
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                placeholder="예: TLJ 신규 고정 배차 차량 확인 완료"
                className="text-xs h-9"
                disabled={!data.writeControlEnabled || submitting}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPendingDecision(null)}
                disabled={submitting}
                className="text-xs"
              >
                취소
              </Button>
              <Button
                type="button"
                size="sm"
                variant={pendingDecision?.decision === 'REJECTED' ? 'destructive' : 'default'}
                onClick={executeReviewDecision}
                disabled={!data.writeControlEnabled || submitting}
                className="text-xs gap-1.5"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {pendingDecision?.decision === 'APPROVED' ? '승인 실행 (Step-up MFA)' : '반려 실행 (Step-up MFA)'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <StepUpMfaDialog
        open={stepUpOpen}
        onOpenChange={setStepUpOpen}
        onVerified={() => {
          void executeReviewDecision()
        }}
      />
    </div>
  )
}
