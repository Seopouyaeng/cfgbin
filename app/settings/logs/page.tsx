'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Filter, RefreshCw, FileText } from 'lucide-react'
import Link from 'next/link'
import { Navbar } from '@/components/layout/navbar'

interface ActivityLog {
  id: string
  action_type: 
    | 'account_added' 
    | 'account_deleted' 
    | 'account_updated' 
    | 'domain_added' 
    | 'domain_deleted' 
    | 'domain_updated'
    | 'template_added'
    | 'template_updated'
    | 'template_deleted'
    | 'brand_rule_added'
    | 'brand_rule_updated'
    | 'brand_rule_deleted'
  entity_type: 'account' | 'domain' | 'template' | 'brand_rule'
  entity_id?: string
  entity_name?: string
  details?: Record<string, any>
  created_at: string
}

interface LogsResponse {
  logs: ActivityLog[]
  total: number
  limit: number
  offset: number
}

async function fetchLogs(
  actionType?: string,
  entityType?: string,
  limit: number = 50,
  offset: number = 0
): Promise<LogsResponse> {
  const token = localStorage.getItem('auth_token')
  const params = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
  })
  if (actionType) params.append('action_type', actionType)
  if (entityType) params.append('entity_type', entityType)

  const res = await fetch(`/api/logs?${params.toString()}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch logs')
  return res.json()
}

function getActionLabel(actionType: string): string {
  switch (actionType) {
    case 'account_added':
      return 'Account Ditambahkan'
    case 'account_deleted':
      return 'Account Dihapus'
    case 'account_updated':
      return 'Account Diperbarui'
    case 'domain_added':
      return 'Domain Ditambahkan'
    case 'domain_deleted':
      return 'Domain Dihapus'
    case 'domain_updated':
      return 'Domain Diperbarui'
    case 'template_added':
      return 'Template Ditambahkan'
    case 'template_updated':
      return 'Template Diperbarui'
    case 'template_deleted':
      return 'Template Dihapus'
    case 'brand_rule_added':
      return 'Brand Rule Ditambahkan'
    case 'brand_rule_updated':
      return 'Brand Rule Diperbarui'
    case 'brand_rule_deleted':
      return 'Brand Rule Dihapus'
    default:
      return actionType
  }
}

function getActionColor(actionType: string): string {
  switch (actionType) {
    case 'account_added':
    case 'domain_added':
    case 'template_added':
    case 'brand_rule_added':
      return 'bg-green-100 text-green-800 border-green-200'
    case 'account_deleted':
    case 'domain_deleted':
    case 'template_deleted':
    case 'brand_rule_deleted':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'account_updated':
    case 'domain_updated':
    case 'template_updated':
    case 'brand_rule_updated':
      return 'bg-blue-100 text-blue-800 border-blue-200'
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  return new Intl.DateTimeFormat('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

export default function LogsPage() {
  const [filterActionType, setFilterActionType] = useState<string>('all')
  const [filterEntityType, setFilterEntityType] = useState<string>('all')
  const [showFilters, setShowFilters] = useState(false)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['activity-logs', filterActionType, filterEntityType],
    queryFn: () =>
      fetchLogs(
        filterActionType !== 'all' ? filterActionType : undefined,
        filterEntityType !== 'all' ? filterEntityType : undefined
      ),
  })

  const hasActiveFilters = filterActionType !== 'all' || filterEntityType !== 'all'

  const clearFilters = () => {
    setFilterActionType('all')
    setFilterEntityType('all')
  }

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl mx-auto">
            <p>Memuat log aktivitas...</p>
          </div>
        </main>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-4xl mx-auto">
            <Card>
              <CardContent className="pt-6">
                <p className="text-red-500">Error: {error instanceof Error ? error.message : 'Gagal memuat log'}</p>
                <Button onClick={() => refetch()} className="mt-4">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Coba Lagi
                </Button>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    )
  }

  const logs = data?.logs || []
  const total = data?.total || 0

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-4xl mx-auto">
          <Link href="/settings/templates">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Kembali ke Settings
            </Button>
          </Link>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Log Aktivitas
                  </CardTitle>
                  <CardDescription>
                    Rekam aktivitas user: menambah atau menghapus domain dan account
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowFilters(!showFilters)}
                  >
                    <Filter className="mr-2 h-4 w-4" />
                    Filter
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Refresh
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Filters */}
              {showFilters && (
                <div className="mb-6 p-4 border rounded-lg space-y-4 bg-gray-50">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Tipe Aksi
                      </label>
                      <select
                        value={filterActionType}
                        onChange={(e) => setFilterActionType(e.target.value)}
                        className="w-full px-3 py-2 border rounded-md"
                      >
                        <option value="all">Semua</option>
                        <option value="account_added">Account Ditambahkan</option>
                        <option value="account_deleted">Account Dihapus</option>
                        <option value="account_updated">Account Diperbarui</option>
                        <option value="domain_added">Domain Ditambahkan</option>
                        <option value="domain_deleted">Domain Dihapus</option>
                        <option value="domain_updated">Domain Diperbarui</option>
                        <option value="template_added">Template Ditambahkan</option>
                        <option value="template_updated">Template Diperbarui</option>
                        <option value="template_deleted">Template Dihapus</option>
                        <option value="brand_rule_added">Brand Rule Ditambahkan</option>
                        <option value="brand_rule_updated">Brand Rule Diperbarui</option>
                        <option value="brand_rule_deleted">Brand Rule Dihapus</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Tipe Entity
                      </label>
                      <select
                        value={filterEntityType}
                        onChange={(e) => setFilterEntityType(e.target.value)}
                        className="w-full px-3 py-2 border rounded-md"
                      >
                        <option value="all">Semua</option>
                        <option value="account">Account</option>
                        <option value="domain">Domain</option>
                        <option value="template">Template</option>
                        <option value="brand_rule">Brand Rule</option>
                      </select>
                    </div>
                  </div>
                  {hasActiveFilters && (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Hapus Filter
                    </Button>
                  )}
                </div>
              )}

              {/* Logs List */}
              {logs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Tidak ada log aktivitas.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-sm text-muted-foreground mb-4">
                    Menampilkan {logs.length} dari {total} log
                  </div>
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 border rounded-lg hover:bg-accent transition-colors"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge
                              className={getActionColor(log.action_type)}
                            >
                              {getActionLabel(log.action_type)}
                            </Badge>
                            <span className="text-sm text-muted-foreground">
                              {log.entity_type === 'account' ? 'Account' : 
                               log.entity_type === 'domain' ? 'Domain' :
                               log.entity_type === 'template' ? 'Template' : 'Brand Rule'}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {log.entity_name && (
                              <p className="font-medium">
                                {log.entity_type === 'account' ? 'Account' : 
                                 log.entity_type === 'domain' ? 'Domain' :
                                 log.entity_type === 'template' ? 'Template' : 'Brand Rule'}:{' '}
                                <span className="text-primary">{log.entity_name}</span>
                              </p>
                            )}
                            {log.details && Object.keys(log.details).length > 0 && (
                              <div className="text-sm text-muted-foreground">
                                {log.details.cf_email && (
                                  <p>Email: {log.details.cf_email}</p>
                                )}
                                {log.details.cpanel_ip && (
                                  <p>cPanel IP: {log.details.cpanel_ip}</p>
                                )}
                                {log.details.cf_zone_id && (
                                  <p>Zone ID: {log.details.cf_zone_id}</p>
                                )}
                                {log.details.status && (
                                  <p>Status: {log.details.status}</p>
                                )}
                              </div>
                            )}
                            <p className="text-xs text-muted-foreground mt-2">
                              {formatDate(log.created_at)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

