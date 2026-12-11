'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Key,
  Search,
  ShieldAlert,
  ShieldCheck,
  Webhook,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DbSecurityDashboardData } from '@/services/db-control/types'

interface DbSecurityClientProps {
  data: DbSecurityDashboardData
  initialSourceApp: string
  initialSearch: string
}

const SOURCE_APPS = [
  'ALL',
  'ORDERAPP',
  'G-MANAGER',
  'WMS-G',
  'GLIFE-WEB-APP',
  'MOBILE-APP',
  'STORE-INV',
  'OPEN-API',
  'GLIFE-DISPATCH',
  'SYSTEM',
] as const

export function DbSecurityClient({
  data,
  initialSourceApp,
  initialSearch,
}: DbSecurityClientProps) {
  const router = useRouter()
  const [sourceApp, setSourceApp] = React.useState(initialSourceApp)
  const [search, setSearch] = React.useState(initialSearch)
  const [expandedAuditId, setExpandedAuditId] = React.useState<string | null>(null)

  const applyAuditFilter = (nextSource: string, nextSearch: string) => {
    const sp = new URLSearchParams()
    if (nextSource && nextSource !== 'ALL') sp.set('sourceApp', nextSource)
    if (nextSearch.trim()) sp.set('search', nextSearch.trim())
    const qs = sp.toString()
    router.push(qs ? `/admin/db/security?${qs}` : '/admin/db/security')
  }

  const lint = data.securityLint

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Built-in Splinter Security Linter Summary (No Management API PAT required) */}
      <Card>
        <CardHeader className="pb-3 border-b border-border/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                내장 PostgreSQL 보안 린터 (`admin_run_security_lint`)
              </CardTitle>
              <CardDescription className="text-xs">
                외부 Management API PAT 없이 DB 시스템 카탈로그에서 RLS·뷰·함수 취약점을 실시간 점검합니다.
              </CardDescription>
            </div>
            {lint && (
              <Badge variant="outline" className="font-mono text-[11px] w-fit">
                검사 시각: {new Date(lint.captured_at).toLocaleTimeString()}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {!lint ? (
            <div className="text-xs text-muted-foreground">
              `admin_run_security_lint()` RPC 결과를 불러오지 못했습니다.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { label: 'RLS 미활성 테이블', count: lint.summary.rls_disabled_count },
                  { label: 'anon 허용 정책', count: lint.summary.permissive_anon_policies_count },
                  { label: 'SECURITY DEFINER 뷰', count: lint.summary.security_definer_views_count },
                  { label: 'search_path 미고정 함수', count: lint.summary.mutable_search_path_funcs_count },
                  { label: 'anon 실행 가능 SECDEF 함수', count: lint.summary.anon_executable_secdef_funcs_count },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-lg border p-3 ${
                      item.count === 0
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-rose-500/40 bg-rose-500/5'
                    }`}
                  >
                    <div className="text-[11px] text-muted-foreground">{item.label}</div>
                    <div
                      className={`text-xl font-bold font-mono tabular-nums mt-1 flex items-center gap-1.5 ${
                        item.count === 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {item.count === 0 ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <ShieldAlert className="w-4 h-4" />
                      )}
                      {item.count}
                    </div>
                  </div>
                ))}
              </div>

              {/* Detailed Findings Lists */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                {lint.findings.permissive_anon_policies.length > 0 && (
                  <div className="rounded-md border border-rose-500/30 p-3 space-y-2">
                    <div className="font-semibold text-rose-600 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      anon / public 허용 정책 ({lint.findings.permissive_anon_policies.length})
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1 font-mono text-[11px]">
                      {lint.findings.permissive_anon_policies.map((p) => (
                        <div
                          key={`${p.table}:${p.policy}`}
                          className="flex items-center justify-between py-1 border-b border-border/40 gap-2"
                        >
                          <span className="font-semibold">{p.table}</span>
                          <span className="text-muted-foreground truncate">{p.policy}</span>
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {p.cmd}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(lint.findings.rls_disabled_tables.length > 0 ||
                  lint.findings.security_definer_views.length > 0 ||
                  lint.findings.mutable_search_path_functions.length > 0 ||
                  lint.findings.anon_executable_secdef_functions.length > 0) && (
                  <div className="rounded-md border border-amber-500/30 p-3 space-y-2.5">
                    {lint.findings.rls_disabled_tables.length > 0 && (
                      <div>
                        <div className="font-semibold text-rose-600 mb-1">
                          RLS 미활성 테이블 ({lint.findings.rls_disabled_tables.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {lint.findings.rls_disabled_tables.map((t) => (
                            <Badge key={t} variant="destructive" className="font-mono text-[10px]">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {lint.findings.security_definer_views.length > 0 && (
                      <div>
                        <div className="font-semibold text-amber-600 mb-1">
                          SECURITY DEFINER 뷰 ({lint.findings.security_definer_views.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {lint.findings.security_definer_views.map((v) => (
                            <Badge key={v} variant="outline" className="font-mono text-[10px] border-amber-400">
                              {v}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {lint.findings.anon_executable_secdef_functions.length > 0 && (
                      <div>
                        <div className="font-semibold text-amber-600 mb-1">
                          anon 실행 가능 SECURITY DEFINER 함수 ({lint.findings.anon_executable_secdef_functions.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {lint.findings.anon_executable_secdef_functions.map((f) => (
                            <Badge key={f} variant="outline" className="font-mono text-[10px]">
                              {f}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {lint.findings.mutable_search_path_functions.length > 0 && (
                      <div>
                        <div className="font-semibold text-rose-600 mb-1">
                          search_path 미고정 함수 ({lint.findings.mutable_search_path_functions.length})
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {lint.findings.mutable_search_path_functions.map((f) => (
                            <Badge key={f} variant="destructive" className="font-mono text-[10px]">
                              {f}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 2. Tabs: Cross-App Audit Trail vs API Keys & Webhooks Governance */}
      <Tabs defaultValue="audit" className="space-y-4">
        <TabsList>
          <TabsTrigger value="audit" className="text-xs">
            크로스앱 감사 로그 ({data.totalAuditCount.toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="keys" className="text-xs">
            Open API 키 ({data.apiKeys.length})
          </TabsTrigger>
          <TabsTrigger value="webhooks" className="text-xs">
            웹훅 상태 ({data.webhooks.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="audit">
          <Card>
            <CardHeader className="pb-3 border-b border-border/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold">크로스앱 불변 감사 원장 (`audit_logs`)</CardTitle>
                  <CardDescription className="text-xs">
                    `source_app` 서버 주입 기준으로 전 시스템의 보안·운영 변경 이력을 추적합니다.
                  </CardDescription>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    applyAuditFilter(sourceApp, search)
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="설명, 수행자, 엔티티 ID..."
                      className="pl-8 h-8 text-xs w-56"
                    />
                  </div>
                  <Button type="submit" size="sm" variant="outline" className="h-8 text-xs">
                    검색
                  </Button>
                </form>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SOURCE_APPS.map((app) => (
                  <Button
                    key={app}
                    type="button"
                    size="sm"
                    variant={sourceApp === app ? 'default' : 'outline'}
                    onClick={() => {
                      setSourceApp(app)
                      applyAuditFilter(app, search)
                    }}
                    className="h-7 px-2.5 text-[11px] font-mono"
                  >
                    {app}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead className="w-8" />
                    <TableHead>일시</TableHead>
                    <TableHead>Source App</TableHead>
                    <TableHead>수행자</TableHead>
                    <TableHead>행위 / 대상</TableHead>
                    <TableHead>설명</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.auditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                        조건에 일치하는 감사 로그가 없습니다.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.auditLogs.map((log) => {
                      const isExpanded = expandedAuditId === log.id
                      return (
                        <React.Fragment key={log.id}>
                          <TableRow
                            className="text-xs cursor-pointer hover:bg-muted/40"
                            onClick={() => setExpandedAuditId(isExpanded ? null : log.id)}
                          >
                            <TableCell className="text-muted-foreground">
                              {log.diff_data ? (
                                isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )
                              ) : null}
                            </TableCell>
                            <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                              {new Date(log.created_at).toLocaleString()}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-mono text-[10px]">
                                {log.source_app || 'GLIFE-WEB-APP'}
                              </Badge>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <span className="font-medium">{log.actor_name || 'System'}</span>
                              {log.actor_role && (
                                <span className="text-[10px] text-muted-foreground ml-1">
                                  ({log.actor_role})
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-[11px] whitespace-nowrap">
                              {log.action_type} · {log.entity_type}
                            </TableCell>
                            <TableCell className="max-w-[340px] truncate" title={log.description}>
                              {log.description}
                            </TableCell>
                          </TableRow>
                          {isExpanded && log.diff_data && (
                            <TableRow className="bg-muted/30">
                              <TableCell colSpan={6} className="p-3">
                                <pre className="text-[11px] font-mono overflow-x-auto bg-background border rounded-md p-2.5">
                                  {JSON.stringify(log.diff_data, null, 2)}
                                </pre>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="keys">
          <Card>
            <CardHeader className="pb-3 border-b border-border/80">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Key className="w-4 h-4 text-blue-600" />
                Open REST API 키 거버넌스 (Read-Only)
              </CardTitle>
              <CardDescription className="text-xs">
                활성 키 중 90일 이상 미사용 키를 경고 표시합니다. (`hashed_secret` 미노출)
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead>명칭</TableHead>
                    <TableHead>Prefix</TableHead>
                    <TableHead>권한</TableHead>
                    <TableHead className="text-right">Rate Limit</TableHead>
                    <TableHead>상태</TableHead>
                    <TableHead>마지막 사용</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.apiKeys.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-6 text-xs text-muted-foreground">
                        등록된 Open API 키가 없습니다.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.apiKeys.map((k) => (
                      <TableRow key={k.id} className="text-xs">
                        <TableCell className="font-semibold">{k.name}</TableCell>
                        <TableCell className="font-mono text-[11px]">{k.key_prefix}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {k.permissions.map((perm) => (
                              <Badge key={perm} variant="outline" className="font-mono text-[10px]">
                                {perm}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {k.rate_limit_per_minute}/min
                        </TableCell>
                        <TableCell>
                          {!k.is_active ? (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground">
                              REVOKED
                            </Badge>
                          ) : k.is_stale_90d ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] text-amber-600 border-amber-400 bg-amber-500/10"
                            >
                              STALE (&gt;90d)
                            </Badge>
                          ) : (
                            <Badge className="text-[10px] bg-emerald-500/15 text-emerald-700 border-emerald-500/30">
                              ACTIVE
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {k.last_used_at ? new Date(k.last_used_at).toLocaleString() : '미사용'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="webhooks">
          <Card>
            <CardHeader className="pb-3 border-b border-border/80">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Webhook className="w-4 h-4 text-emerald-600" />
                실시간 웹훅 전송 상태 관제 (Read-Only)
              </CardTitle>
              <CardDescription className="text-xs">
                `secret_key`는 응답에서 완전히 배제되며, 실패 횟수와 최근 HTTP 응답 코드만 모니터링합니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead>Endpoint URL</TableHead>
                    <TableHead>구독 이벤트</TableHead>
                    <TableHead>최근 응답</TableHead>
                    <TableHead className="text-right">실패 횟수</TableHead>
                    <TableHead>최근 발송</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.webhooks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-6 text-xs text-muted-foreground">
                        등록된 웹훅 엔드포인트가 없습니다.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.webhooks.map((wh) => (
                      <TableRow key={wh.id} className="text-xs">
                        <TableCell className="font-mono font-semibold max-w-[260px] truncate">
                          {wh.url}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {wh.subscribed_events.map((ev) => (
                              <Badge key={ev} variant="outline" className="font-mono text-[10px]">
                                {ev}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          {wh.last_status_code ? (
                            <Badge
                              variant="outline"
                              className={`font-mono text-[10px] ${
                                wh.last_status_code >= 200 && wh.last_status_code < 300
                                  ? 'text-emerald-600 border-emerald-400'
                                  : 'text-rose-600 border-rose-400'
                              }`}
                            >
                              {wh.last_status_code}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          <span className={wh.failure_count > 0 ? 'text-rose-600 font-bold' : ''}>
                            {wh.failure_count}회
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {wh.last_triggered_at ? new Date(wh.last_triggered_at).toLocaleString() : '-'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
