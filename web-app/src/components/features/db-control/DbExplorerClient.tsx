'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  EyeOff,
  Loader2,
  Lock,
  Search,
  Table2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { exportExplorerTableCsvAction } from '@/app/(dashboard)/admin/db/explorer/actions'
import type { DbExplorerDashboardData, ExplorerDomain } from '@/services/db-control/types'

interface DbExplorerClientProps {
  data: DbExplorerDashboardData
}

const DOMAINS: readonly ExplorerDomain[] = [
  'ALL',
  'ORDERAPP',
  'G-MANAGER',
  'WMS-G',
  'STORE-INV',
  'GLIFE-DISPATCH',
  'CORE',
]

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

function formatCellValue(val: unknown): string {
  if (val === null || val === undefined) return 'NULL'
  if (typeof val === 'object') {
    const json = JSON.stringify(val)
    return json.length > 80 ? `${json.slice(0, 77)}...` : json
  }
  const str = String(val)
  return str.length > 80 ? `${str.slice(0, 77)}...` : str
}

export function DbExplorerClient({ data }: DbExplorerClientProps) {
  const router = useRouter()
  const [tableSearch, setTableSearch] = React.useState('')
  const [exporting, setExporting] = React.useState(false)

  const navigateTo = (domain: string, table: string, page = 1) => {
    const sp = new URLSearchParams()
    if (domain !== 'ALL') sp.set('domain', domain)
    sp.set('table', table)
    if (page > 1) sp.set('page', String(page))
    router.push(`/admin/db/explorer?${sp.toString()}`)
  }

  const filteredTables = React.useMemo(() => {
    const q = tableSearch.trim().toLowerCase()
    if (!q) return data.tables
    return data.tables.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    )
  }, [data.tables, tableSearch])

  const selectedMeta = data.tables.find((t) => t.name === data.selectedTable)
  const totalPages = Math.max(1, Math.ceil(data.totalRows / data.pageSize))

  const handleSafeExport = async () => {
    setExporting(true)
    const res = await exportExplorerTableCsvAction(data.selectedTable)
    setExporting(false)

    if (!res.ok || !res.csv || !res.filename) {
      toast.error(res.error || 'CSV Export에 실패했습니다.')
      return
    }

    const blob = new Blob(['\uFEFF' + res.csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = res.filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    toast.success(
      `PII 마스킹 CSV 다운로드 완료 (${res.rowCount ?? 0}건) — audit_logs에 DATA_EXPORT 기록됨`
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Domain Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {DOMAINS.map((domain) => (
            <Button
              key={domain}
              type="button"
              size="sm"
              variant={data.selectedDomain === domain ? 'default' : 'outline'}
              onClick={() => navigateTo(domain, data.selectedTable, 1)}
              className="h-7 px-2.5 text-[11px] font-mono"
            >
              {domain}
            </Button>
          ))}
        </div>

        <Badge
          variant="outline"
          className="font-mono text-[11px] border-emerald-500/40 text-emerald-600 bg-emerald-500/10 gap-1"
        >
          <Lock className="w-3 h-3" />
          Allowlist Read-Only · PII Auto-Masking
        </Badge>
      </div>

      {/* 2. Split Explorer Layout: Left Allowlisted Table List + Right Read-Only Data Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2.5 border-b border-border/80">
            <CardTitle className="text-sm font-bold flex items-center gap-1.5">
              <Database className="w-4 h-4 text-blue-600" />
              승인 테이블 ({filteredTables.length})
            </CardTitle>
            <div className="relative mt-2">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="테이블 검색..."
                className="pl-8 h-8 text-xs font-mono"
              />
            </div>
          </CardHeader>
          <CardContent className="p-2 max-h-[620px] overflow-y-auto space-y-1">
            {filteredTables.map((t) => {
              const isSelected = t.name === data.selectedTable
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => navigateTo(data.selectedDomain, t.name, 1)}
                  className={`w-full text-left rounded-md px-2.5 py-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted text-foreground'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold truncate">{t.name}</span>
                    <span
                      className={`font-mono text-[10px] tabular-nums shrink-0 ${
                        isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                      }`}
                    >
                      {t.liveRows.toLocaleString()}
                    </span>
                  </div>
                  <div
                    className={`text-[10px] truncate mt-0.5 ${
                      isSelected ? 'text-primary-foreground/75' : 'text-muted-foreground'
                    }`}
                  >
                    {t.description}
                  </div>
                </button>
              )
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-9 min-w-0">
          <CardHeader className="pb-3 border-b border-border/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold font-mono flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-indigo-600" />
                  public.{data.selectedTable}
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {data.totalRows.toLocaleString()} rows
                  </Badge>
                  {selectedMeta && (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {formatBytes(selectedMeta.totalBytes)}
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  {selectedMeta?.description || '읽기 전용 테이블 미리보기 (직접 행 수정은 Supabase Studio 사용)'}
                </CardDescription>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSafeExport}
                disabled={exporting || data.totalRows === 0}
                className="gap-1.5 text-xs shrink-0"
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Safe CSV Export (감사 기록)
              </Button>
            </div>

            {(data.redactedColumns.length > 0 || data.maskedColumns.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 text-[11px]">
                <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                {data.redactedColumns.length > 0 && (
                  <Badge variant="outline" className="font-mono text-[10px] border-rose-400 text-rose-600">
                    시크릿 차단: {data.redactedColumns.join(', ')}
                  </Badge>
                )}
                {data.maskedColumns.length > 0 && (
                  <Badge variant="outline" className="font-mono text-[10px] border-amber-400 text-amber-600">
                    PII 마스킹: {data.maskedColumns.join(', ')}
                  </Badge>
                )}
              </div>
            )}
          </CardHeader>

          <CardContent className="p-0">
            {data.error ? (
              <div className="p-6 text-xs text-rose-600">{data.error}</div>
            ) : data.rows.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                테이블에 데이터가 없습니다.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="text-[11px]">
                      {data.columns.map((col) => (
                        <TableHead key={col} className="font-mono whitespace-nowrap">
                          {col}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.rows.map((row, idx) => (
                      <TableRow key={String(row.id ?? idx)} className="text-[11px]">
                        {data.columns.map((col) => {
                          const formatted = formatCellValue(row[col])
                          const isRedacted = formatted === '[REDACTED]'
                          return (
                            <TableCell
                              key={col}
                              className={`font-mono whitespace-nowrap max-w-[260px] truncate ${
                                isRedacted
                                  ? 'text-rose-600 font-semibold'
                                  : formatted === 'NULL'
                                    ? 'text-muted-foreground/60 italic'
                                    : ''
                              }`}
                              title={formatted}
                            >
                              {formatted}
                            </TableCell>
                          )
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
              <span className="font-mono tabular-nums">
                Page {data.page} / {totalPages} (총 {data.totalRows.toLocaleString()}건)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={data.page <= 1}
                  onClick={() => navigateTo(data.selectedDomain, data.selectedTable, data.page - 1)}
                  className="h-7 px-2 text-xs gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> 이전
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={data.page >= totalPages}
                  onClick={() => navigateTo(data.selectedDomain, data.selectedTable, data.page + 1)}
                  className="h-7 px-2 text-xs gap-1"
                >
                  다음 <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
