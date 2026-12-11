import * as React from 'react'
import { redirect } from 'next/navigation'
import { AuthError, requirePlatformAdminWithMfa } from '@/lib/auth/guard'
import { DbControlNav } from '@/components/features/db-control/DbControlNav'

export const dynamic = 'force-dynamic'

export default async function DbControlLayout({
  children,
}: {
  children: React.ReactNode
}) {
  try {
    await requirePlatformAdminWithMfa()
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      if (err.code === 'MFA_AAL2_REQUIRED') {
        redirect('/settings/security?enforce_mfa=1')
      }
      if (err.code === 'UNAUTHENTICATED') {
        redirect('/login')
      }
    }
    redirect('/dashboard')
  }

  return (
    <div className="flex flex-col gap-6">
      <DbControlNav />
      {children}
    </div>
  )
}
