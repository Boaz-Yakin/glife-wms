'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Activity, BellRing, Database, Lock, RefreshCw, ShieldCheck, Table2, Truck, Wrench } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const TABS = [
  { href: '/admin/db', label: 'Control Overview', icon: Database },
  { href: '/admin/db/integrity', label: 'Integrity Engine', icon: Wrench },
  { href: '/admin/db/explorer', label: 'Table Explorer', icon: Table2 },
  { href: '/admin/db/dispatch', label: 'GLIFE-DISPATCH', icon: Truck },
  { href: '/admin/db/telemetry', label: 'DB Telemetry & Locks', icon: Activity },
  { href: '/admin/db/security', label: 'Security Lint & Audit', icon: ShieldCheck },
  { href: '/admin/db/alerts', label: 'Alerts & Schedules', icon: BellRing },
] as const

export function DbControlNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [isRefreshing, startTransition] = React.useTransition()

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-4 border-b border-border pb-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              GLIFE DB Control Plane
            </h1>
            <Badge
              variant="outline"
              className="text-[11px] font-mono border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 gap-1"
            >
              <Lock className="w-3 h-3" />
              Phase 4 · Full Control Plane
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono">
              SUPER_ADMIN · AAL2
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Shared Supabase 통합 관제 — ORDERAPP · G-MANAGER · WMS-G · Mobile-App · Store-Inv · GLIFE-DISPATCH · Open API
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="gap-1.5 text-xs shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          실시간 새로고침
        </Button>
      </div>

      <nav className="flex flex-wrap items-center gap-1.5">
        {TABS.map((tab) => {
          const isActive = pathname === tab.href
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
