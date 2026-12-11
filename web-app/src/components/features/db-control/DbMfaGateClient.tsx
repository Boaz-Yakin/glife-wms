'use client'

import * as React from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/lib/supabase/client'

interface DbMfaGateClientProps {
  nextPath: string
}

interface VerifiedTotpFactor {
  id: string
  friendly_name?: string
  status: string
}

const ROUTE_LABELS: Record<string, string> = {
  '/admin/db': 'Control Overview',
  '/admin/db/integrity': 'Integrity Engine',
  '/admin/db/explorer': 'Table Explorer',
  '/admin/db/dispatch': 'GLIFE-DISPATCH',
  '/admin/db/telemetry': 'DB Telemetry & Locks',
  '/admin/db/security': 'Security Lint & Audit',
  '/admin/db/alerts': 'Alerts & Schedules',
}

export function DbMfaGateClient({ nextPath }: DbMfaGateClientProps) {
  const supabase = React.useMemo(() => createClient(), [])

  const [loading, setLoading] = React.useState(true)
  const [verifiedFactor, setVerifiedFactor] = React.useState<VerifiedTotpFactor | null>(null)

  // Enrollment state (when user has no verified TOTP yet)
  const [enrolling, setEnrolling] = React.useState(false)
  const [enrollData, setEnrollData] = React.useState<{
    id: string
    qrCode: string
    secret: string
  } | null>(null)
  const [copiedSecret, setCopiedSecret] = React.useState(false)

  // Shared 6-digit OTP input state
  const [code, setCode] = React.useState('')
  const [verifying, setVerifying] = React.useState(false)

  const targetLabel = ROUTE_LABELS[nextPath] || nextPath

  const loadFactorState = React.useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.mfa.listFactors()
      if (error) {
        toast.error(`2FA 상태 조회 실패: ${error.message}`)
        setVerifiedFactor(null)
        return
      }
      const totpList = (data?.totp || []) as VerifiedTotpFactor[]
      const active = totpList.find((f) => f.status === 'verified') || null
      setVerifiedFactor(active)
    } catch {
      toast.error('2단계 인증 상태를 확인하는 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }, [supabase])

  React.useEffect(() => {
    void loadFactorState()
  }, [loadFactorState])

  const handleStartEnroll = async () => {
    setEnrolling(true)
    setCode('')
    try {
      // Clean up any abandoned unverified factors first so enroll never hits friendly-name conflict
      const { data: existing } = await supabase.auth.mfa.listFactors()
      const allFactors = (existing?.all || []) as Array<{ id: string; status: string; factor_type: string }>
      for (const f of allFactors) {
        if (f.factor_type === 'totp' && f.status === 'unverified') {
          await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => undefined)
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'GLIFE DB Control Plane',
        issuer: 'Glife WMS',
      })

      if (error || !data) {
        toast.error(`QR 코드 생성 실패: ${error?.message || '알 수 없는 오류'}`)
        return
      }

      setEnrollData({
        id: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      })
    } catch {
      toast.error('Google Authenticator 등록 시작 중 오류가 발생했습니다.')
    } finally {
      setEnrolling(false)
    }
  }

  const handleVerifyAndEnter = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanCode = code.trim().replace(/[^0-9]/g, '')
    if (cleanCode.length !== 6) {
      toast.error('6자리 숫자 인증 코드를 입력해주세요.')
      return
    }

    const factorId = verifiedFactor?.id || enrollData?.id
    if (!factorId) {
      toast.error('먼저 Google Authenticator QR 코드를 생성해주세요.')
      return
    }

    setVerifying(true)
    try {
      const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
        factorId,
      })
      if (challengeErr || !challenge) {
        toast.error(`인증 챌린지 생성 실패: ${challengeErr?.message || '오류'}`)
        setVerifying(false)
        return
      }

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: cleanCode,
      })

      if (verifyErr) {
        toast.error('인증 코드가 일치하지 않습니다. 앱의 최신 6자리 숫자를 다시 입력하세요.')
        setVerifying(false)
        return
      }

      toast.success('2단계 인증(AAL2)이 완료되었습니다. DB Control Plane으로 이동합니다.')
      // Full navigation ensures fresh AAL2 session cookie and bypasses any prefetched redirect cache
      window.location.assign(nextPath)
    } catch {
      toast.error('OTP 검증 처리 중 오류가 발생했습니다.')
      setVerifying(false)
    }
  }

  const handleCopySecret = (secret: string) => {
    void navigator.clipboard.writeText(secret)
    setCopiedSecret(true)
    toast.info('시크릿 키가 클립보드에 복사되었습니다.')
    setTimeout(() => setCopiedSecret(false), 2000)
  }

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[11px] gap-1"
          >
            <Lock className="w-3 h-3" />
            AAL2 REQUIRED
          </Badge>
          <Badge variant="secondary" className="font-mono text-[11px]">
            요청 메뉴: {targetLabel}
          </Badge>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          GLIFE DB Control Plane · 2단계 인증 필요
        </h1>
        <p className="text-sm text-muted-foreground">
          Shared Supabase 운영 DB 관제 화면(<code className="font-mono text-xs">{nextPath}</code>)은{' '}
          <strong className="text-foreground">SUPER_ADMIN + Google Authenticator (OTP · AAL2)</strong>{' '}
          인증 완료 후 열립니다. 아래에서 바로 등록·인증하시면 요청하신 메뉴로 자동 이동합니다.
        </p>
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader className="pb-4 border-b border-border/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base">
                {loading
                  ? '인증 상태 확인 중...'
                  : verifiedFactor
                    ? 'Google Authenticator 6자리 코드 인증'
                    : 'Google Authenticator (OTP) 최초 등록'}
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {verifiedFactor
                  ? `등록된 기기(${verifiedFactor.friendly_name || 'Google Authenticator'})의 6자리 코드를 입력해 세션을 AAL2로 승격하세요.`
                  : '현재 계정에 등록된 Google OTP가 없습니다. 1분 안에 QR 스캔으로 등록을 완료할 수 있습니다.'}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          {loading ? (
            <div className="py-10 flex items-center justify-center text-sm text-muted-foreground gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              MFA 등록 상태를 불러오는 중입니다...
            </div>
          ) : verifiedFactor ? (
            <form onSubmit={handleVerifyAndEnter} className="space-y-4">
              <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  등록된 OTP 앱: <strong className="text-foreground">{verifiedFactor.friendly_name || 'Google Authenticator'}</strong>
                </span>
              </div>

              <div className="space-y-2">
                <Label htmlFor="db-mfa-code" className="text-xs font-medium">
                  Google Authenticator 6자리 코드
                </Label>
                <Input
                  id="db-mfa-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
                  disabled={verifying}
                  className="h-12 text-center text-2xl tracking-[0.35em] font-mono font-semibold"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/dashboard" />}
                >
                  대시보드로 돌아가기
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={verifying || code.length !== 6}
                  className="gap-1.5"
                >
                  {verifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      인증 중...
                    </>
                  ) : (
                    <>
                      인증하고 {targetLabel} 열기
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : !enrollData ? (
            <div className="py-4 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <KeyRound className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <p className="text-sm font-semibold text-foreground">
                  Google Authenticator가 아직 설정되지 않았습니다
                </p>
                <p className="text-xs text-muted-foreground">
                  스마트폰의 Google Authenticator(또는 1Password·Authy) 앱으로 QR 코드를 스캔한 뒤 6자리 코드를 입력하면 즉시 DB Control Plane이 잠금 해제됩니다.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  onClick={handleStartEnroll}
                  disabled={enrolling}
                  className="gap-2"
                >
                  {enrolling ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      QR 코드 생성 중...
                    </>
                  ) : (
                    <>
                      <QrCode className="w-4 h-4" />
                      Google Authenticator QR 등록 시작
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/settings/security?enforce_mfa=1" />}
                >
                  보안 설정 페이지에서 관리
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleVerifyAndEnter} className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <span className="w-5 h-5 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[11px]">
                    1
                  </span>
                  Google Authenticator 앱으로 아래 QR 코드를 스캔하세요
                </div>
                <div className="flex justify-center p-3 bg-white border rounded-xl w-fit mx-auto">
                  <img
                    src={enrollData.qrCode}
                    alt="Google Authenticator QR Code"
                    className="w-48 h-48 rounded"
                  />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <span className="text-[11px] text-muted-foreground block text-center">
                    QR 스캔이 어려운 경우 수동 입력 키:
                  </span>
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-muted rounded-md font-mono text-xs justify-between">
                    <span className="truncate tracking-wider">{enrollData.secret}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs shrink-0"
                      onClick={() => handleCopySecret(enrollData.secret)}
                    >
                      {copiedSecret ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-border/60">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <span className="w-5 h-5 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[11px]">
                    2
                  </span>
                  앱에 표시된 6자리 숫자를 입력하고 완료하세요
                </div>
                <Input
                  id="db-mfa-enroll-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
                  disabled={verifying}
                  className="h-12 text-center text-2xl tracking-[0.35em] font-mono font-semibold max-w-xs mx-auto"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEnrollData(null)}
                  disabled={verifying}
                >
                  취소
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={verifying || code.length !== 6}
                  className="gap-1.5"
                >
                  {verifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      검증 및 활성화 중...
                    </>
                  ) : (
                    <>
                      등록 완료 후 {targetLabel} 열기
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
