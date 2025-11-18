'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { Navbar } from '@/components/layout/navbar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { DeleteConfirmDialog } from '@/components/domains/delete-confirm-dialog'
import { DomainDetailModal } from '@/components/domains/domain-detail-modal'
import { BulkEditDNSModal } from '@/components/domains/bulk-edit-dns-modal'
import { Plus, Settings, Globe, Search, Filter, X, CheckSquare, Square, Edit } from 'lucide-react'
import { useState, useMemo } from 'react'
import { useDomains } from '@/lib/hooks/use-domains'
import { useAccounts } from '@/lib/hooks/use-accounts'
import { useTemplates } from '@/lib/hooks/use-templates'
import { DomainCard } from '@/components/domains/domain-card'
import { DomainCardSkeleton } from '@/components/loading/skeleton'
import { Domain } from '@/lib/hooks/use-domains'

async function deleteDomain(id: string, pin: string): Promise<void> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch(`/api/domains/${id}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pin }),
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to delete domain')
  }
}

async function refreshDomainStatus(id: string): Promise<void> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch(`/api/domains/${id}/status`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to refresh status')
  }
}

export default function DomainsPage() {
  const queryClient = useQueryClient()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [refreshingId, setRefreshingId] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [domainToDelete, setDomainToDelete] = useState<{ id: string; name: string } | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedDomain, setSelectedDomain] = useState<Domain | null>(null)
  const [pinError, setPinError] = useState<string>('')
  const [bulkEditModalOpen, setBulkEditModalOpen] = useState(false)
  
  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('')
  const [filterAccount, setFilterAccount] = useState<string>('all')
  const [filterTemplate, setFilterTemplate] = useState<string>('all')
  const [selectedDomains, setSelectedDomains] = useState<Set<string>>(new Set())
  const [showFilterPopover, setShowFilterPopover] = useState(false)
  const [showSelectPopover, setShowSelectPopover] = useState(false)
  const [isSelectMode, setIsSelectMode] = useState(false)

  const { data: domains, isLoading, error } = useDomains()
  const { data: accounts } = useAccounts()
  const { data: templates } = useTemplates()

  const deleteMutation = useMutation({
    mutationFn: ({ id, pin }: { id: string; pin: string }) => deleteDomain(id, pin),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['domains'] })
      setDeletingId(null)
      setDeleteDialogOpen(false)
      setDomainToDelete(null)
      setSelectedDomains(new Set())
      setPinError('')
    },
    onError: (error: Error) => {
      setPinError(error.message)
    },
  })

  const refreshMutation = useMutation({
    mutationFn: refreshDomainStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['domains'] })
      setRefreshingId(null)
    },
  })

  // Filter and search domains
  const filteredDomains = useMemo(() => {
    if (!domains) return []

    return domains.filter((domain) => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        const matchesName = domain.domain_name.toLowerCase().includes(query)
        const matchesNote = domain.note?.toLowerCase().includes(query) || false
        if (!matchesName && !matchesNote) return false
      }

      // Account filter
      if (filterAccount !== 'all' && domain.cloudflare_accounts.id !== filterAccount) {
        return false
      }

      // Template filter (by cPanel IP)
      if (filterTemplate !== 'all') {
        const template = templates?.find(t => t.id === filterTemplate)
        if (!template) return false
        if (domain.cpanel_ip !== template.server_ip) return false
      }

      return true
    })
  }, [domains, searchQuery, filterAccount, filterTemplate, templates])

  const handleDelete = (id: string, domainName: string) => {
    setDomainToDelete({ id, name: domainName })
    setDeleteDialogOpen(true)
    setPinError('')
  }

  const handleCardClick = (domain: Domain) => {
    setSelectedDomain(domain)
    setDetailModalOpen(true)
  }

  const confirmDelete = (pin: string) => {
    if (domainToDelete) {
      setDeletingId(domainToDelete.id)
      setPinError('')
      deleteMutation.mutate({ id: domainToDelete.id, pin })
    }
  }

  const handleRefresh = async (id: string) => {
    setRefreshingId(id)
    refreshMutation.mutate(id)
  }

  const toggleSelectDomain = (id: string) => {
    const newSelected = new Set(selectedDomains)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedDomains(newSelected)
    // Close popover after first selection to allow user to continue selecting
    if (showSelectPopover) {
      setShowSelectPopover(false)
    }
  }

  const toggleSelectAll = () => {
    if (selectedDomains.size === filteredDomains.length) {
      setSelectedDomains(new Set())
    } else {
      setSelectedDomains(new Set(filteredDomains.map(d => d.id)))
    }
  }

  const clearFilters = () => {
    setSearchQuery('')
    setFilterAccount('all')
    setFilterTemplate('all')
  }

  const hasActiveFilters = searchQuery || filterAccount !== 'all' || filterTemplate !== 'all'

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <Globe className="h-6 w-6 text-green-600" />
              </div>
              <h1 className="text-3xl font-bold">Domains</h1>
            </div>
            <p className="text-muted-foreground ml-14">
              Manage all your Cloudflare domains
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/settings/templates">
              <Button variant="outline">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Button>
            </Link>
            <Link href="/domains/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Domain
              </Button>
            </Link>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mb-6 flex gap-2">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by domain name or note..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Filter Button */}
          <div className="relative">
            <Button
              variant={hasActiveFilters ? "default" : "outline"}
              onClick={() => setShowFilterPopover(!showFilterPopover)}
              className="relative"
            >
              <Filter className="h-4 w-4" />
              {hasActiveFilters && (
                <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center">
                  !
                </span>
              )}
            </Button>
            {showFilterPopover && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setShowFilterPopover(false)}
                />
                <div className="absolute right-0 top-full mt-2 z-50 bg-white rounded-lg shadow-lg border p-4 min-w-[280px]">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-sm">Filters</h3>
                      {hasActiveFilters && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={clearFilters}
                          className="h-6 text-xs"
                        >
                          Clear
                        </Button>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5">Filter by Account</label>
                      <select
                        value={filterAccount}
                        onChange={(e) => setFilterAccount(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
                      >
                        <option value="all">All Accounts</option>
                        {accounts?.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.account_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5">Filter by Template</label>
                      <select
                        value={filterTemplate}
                        onChange={(e) => setFilterTemplate(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
                      >
                        <option value="all">All Templates</option>
                        {templates?.map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.template_name} ({template.server_ip})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Select Button */}
          <div className="relative">
            <Button
              variant={isSelectMode ? "default" : "outline"}
              onClick={() => {
                setIsSelectMode(!isSelectMode)
                if (!isSelectMode) {
                  setShowSelectPopover(true)
                } else {
                  setShowSelectPopover(false)
                }
              }}
            >
              {isSelectMode ? (
                <CheckSquare className="h-4 w-4" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </Button>
            {showSelectPopover && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={(e) => {
                    // Only close if clicking directly on overlay, not on domain cards
                    if (e.target === e.currentTarget) {
                      setShowSelectPopover(false)
                      if (selectedDomains.size === 0) {
                        setIsSelectMode(false)
                      }
                    }
                  }}
                />
                <div 
                  className="absolute right-0 top-full mt-2 z-50 bg-white rounded-lg shadow-lg border p-4 min-w-[200px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm mb-2">Select Domains</h3>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        toggleSelectAll()
                        setShowSelectPopover(false)
                      }}
                      className="w-full"
                    >
                      {selectedDomains.size === filteredDomains.length ? (
                        <>
                          <CheckSquare className="mr-2 h-4 w-4" />
                          Deselect All
                        </>
                      ) : (
                        <>
                          <Square className="mr-2 h-4 w-4" />
                          Select All
                        </>
                      )}
                    </Button>
                    {selectedDomains.size > 0 && (
                      <>
                        <div className="pt-2 border-t">
                          <p className="text-xs text-muted-foreground mb-2">
                            {selectedDomains.size} selected
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedDomains(new Set())
                              setShowSelectPopover(false)
                              setIsSelectMode(false)
                            }}
                            className="w-full"
                          >
                            Clear Selection
                          </Button>
                        </div>
                      </>
                    )}
                    <div className="pt-2 border-t">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setIsSelectMode(false)
                          setShowSelectPopover(false)
                          if (selectedDomains.size === 0) {
                            setSelectedDomains(new Set())
                          }
                        }}
                        className="w-full"
                      >
                        Exit Select Mode
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Bulk Actions */}
        {selectedDomains.size > 0 && (
          <div className="mb-4 flex items-center justify-between p-3 bg-primary/10 rounded-md border border-primary/20">
            <span className="text-sm font-medium">
              {selectedDomains.size} domain{selectedDomains.size > 1 ? 's' : ''} selected
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedDomains(new Set())}
              >
                Clear Selection
              </Button>
              <Button
                size="sm"
                onClick={() => setBulkEditModalOpen(true)}
              >
                <Edit className="mr-2 h-4 w-4" />
                Bulk Edit DNS
              </Button>
            </div>
          </div>
        )}

        {/* Results Count */}
        {!isLoading && domains && (
          <div className="mb-4 text-sm text-muted-foreground">
            Showing {filteredDomains.length} of {domains.length} domain{domains.length !== 1 ? 's' : ''}
          </div>
        )}

        {/* Domains List */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <DomainCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-red-500 text-center">Error: {error.message}</div>
            </CardContent>
          </Card>
        ) : filteredDomains.length === 0 ? (
          <Card className="border-2 border-dashed">
            <CardContent className="pt-12 pb-12">
              <div className="text-center">
                <Globe className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  {hasActiveFilters ? 'No domains match your filters' : 'No domains yet'}
                </h3>
                <p className="text-muted-foreground mb-6">
                  {hasActiveFilters 
                    ? 'Try adjusting your search or filters'
                    : 'Get started by adding your first domain to Cloudflare'}
                </p>
                {hasActiveFilters ? (
                  <Button onClick={clearFilters} variant="outline">
                    Clear Filters
                  </Button>
                ) : (
                  <Link href="/domains/new">
                    <Button size="lg">
                      <Plus className="mr-2 h-4 w-4" />
                      Add Your First Domain
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 ${showSelectPopover ? 'relative z-50' : ''}`}>
              {filteredDomains.map((domain) => (
                <DomainCard
                  key={domain.id}
                  domain={domain}
                  onDelete={handleDelete}
                  onRefresh={handleRefresh}
                  onCardClick={isSelectMode ? undefined : handleCardClick}
                  isDeleting={deletingId === domain.id}
                  isRefreshing={refreshingId === domain.id}
                  isSelectMode={isSelectMode}
                  isSelected={selectedDomains.has(domain.id)}
                  onToggleSelect={toggleSelectDomain}
                />
              ))}
            </div>
          </>
        )}

        {/* Delete Confirmation Dialog */}
        {domainToDelete && (
          <DeleteConfirmDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            domainName={domainToDelete.name}
            onConfirm={confirmDelete}
            isDeleting={deletingId === domainToDelete.id}
            pinError={pinError}
          />
        )}

        {/* Domain Detail Modal */}
        {selectedDomain && (
          <DomainDetailModal
            open={detailModalOpen}
            onOpenChange={setDetailModalOpen}
            domain={selectedDomain}
          />
        )}

        {/* Bulk Edit DNS Modal */}
        <BulkEditDNSModal
          open={bulkEditModalOpen}
          onOpenChange={setBulkEditModalOpen}
          selectedDomains={filteredDomains.filter(d => selectedDomains.has(d.id))}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['domains'] })
          }}
        />
      </main>
    </div>
  )
}
