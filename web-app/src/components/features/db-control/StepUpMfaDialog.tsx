'use client'

import * as React from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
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

interface StepUpMfaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onVerified: () => void
}

/**
 * Inline Step-up MFA modal for write/apply Control Plane actions.
 * Refreshes the Supabase session's JWT AMR `totp` timestamp without signing out.
 */
export function StepUpMfaDialog({ open, onOpenChange, onVerified }: StepUpMfaDialogProps) {
  const [code, setCode] = React.useState('')
  const [verifying, setVerifying] = React.useState(false)

  React.useEffect(() => {
    if (!open) {
      setCode('')
      setVerifying(false)
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanCode = code.trim().replace(/[^0-9]/g, '')
    if (cleanCode.length !== 6) {
      toast.error('6자리 Google OTP 인증 코드를 입력해주세요.')
      return
    }

    setVerifying(true)
    try {
      const supabase = createClient()
      const { data: factorsData, error: factorsErr } = await supabase.auth.mfa.listFactors()
      if (factorsErr || !factorsData) {
        toast.error('등록된 OTP 정보를 조회하지 못했습니다.')
        setVerifying(false)
        return
      }

      const totpFactor = factorsData.totp.find((f) => f.status === 'verified')
      if (!totpFactor) {
        toast.error('활성화된 Google OTP(TOTP)가 없습니다. 보안 설정에서 먼저 등록하세요.')
        setVerifying(false)
        return
      }

      const { data: challengeData, error: challengeErr } = await supabase.auth.mfa.challenge({
        factorId: totpFactor.id,
      })
      if (challengeErr || !challengeData) {
        toast.error(challengeErr?.message || 'OTP 챌린지 발급에 실패했습니다.')
        setVerifying(false)
        return
      }

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: totpFactor.id,
        challengeId: challengeData.id,
        code: cleanCode,
      })
      if (verifyErr) {
        toast.error('OTP 코드가 일치하지 않거나 만료되었습니다.')
        setVerifying(false)
        return
      }

      toast.success('Step-up MFA 재인증이 완료되었습니다. 복구 작업을 이어서 실행합니다.')
      onOpenChange(false)
      onVerified()
    } catch {
      toast.error('Step-up MFA 인증 중 오류가 발생했습니다.')
      setVerifying(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Step-up MFA 재인증 (15분 만료)
          </DialogTitle>
          <DialogDescription className="text-xs">
            데이터베이스 복구(Apply)를 실행하려면 Google Authenticator의 현재 6자리 OTP 코드를 다시 입력해주세요.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="stepup-otp-input" className="text-xs">
              Google OTP 6자리 코드
            </Label>
            <Input
              id="stepup-otp-input"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="000000"
              className="font-mono text-center text-lg tracking-[0.4em] h-11"
              required
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={verifying}
              className="text-xs"
            >
              취소
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={verifying || code.length !== 6}
              className="text-xs gap-1.5"
            >
              {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              인증 후 실행
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
