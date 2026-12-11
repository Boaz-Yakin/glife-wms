import * as React from 'react'
import { redirect } from 'next/navigation'
import { AuthError, requireRole } from '@/lib/auth/guard'
import { createClient } from '@/lib/supabase/server'
import { DbMfaGateClient } from '@/components/features/db-control/DbMfaGateClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '2단계 인증 (Google OTP) | GLIFE DB Control Plane',
  description: 'DB Control Plane 접근을 위한 SUPER_ADMIN Google Authenticator (AAL2) 등록 및 인증',
}

function sanitizeNextPath(raw?: string): string {
  if (!raw || !raw.startsWith('/admin/db')) {
    return '/admin/db'
  }
  if (raw.startsWith('/admin/db-mfa')) {
    return '/admin/db'
  }
  return raw
}

export default async function DbMfaGatePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const params = await searchParams
  const nextPath = sanitizeNextPath(params.next)

  try {
    await requireRole(['SUPER_ADMIN'])
  } catch (err: unknown) {
    if (err instanceof AuthError && err.code === 'UNAUTHENTICATED') {
      redirect('/login')
    }
    redirect('/dashboard')
  }

  // Already AAL2 -> send immediately to requested DB Control submenu
  const supabase = await createClient()
  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (aalData?.currentLevel === 'aal2') {
    redirect(nextPath)
  }

  return <DbMfaGateClient nextPath={nextPath} />
}
