'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { Navbar } from '@/components/layout/navbar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Plus, Settings, Cloud } from 'lucide-react'
import { useState } from 'react'
import { useAccounts } from '@/lib/hooks/use-accounts'
import { AccountCard } from '@/components/accounts/account-card'
import { AccountCardSkeleton } from '@/components/loading/skeleton'
import { DeleteConfirmDialog } from '@/components/accounts/delete-confirm-dialog'

async function deleteAccount(id: string, pin: string): Promise<void> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch(`/api/accounts/${id}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pin }),
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to delete account')
  }
}

export default function AccountsPage() {
  const queryClient = useQueryClient()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedAccount, setSelectedAccount] = useState<{ id: string; name: string } | null>(null)
  const [pinError, setPinError] = useState<string>('')

  const { data: accounts, isLoading, error } = useAccounts()

  const deleteMutation = useMutation({
    mutationFn: ({ id, pin }: { id: string; pin: string }) => deleteAccount(id, pin),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      setDeletingId(null)
      setDeleteDialogOpen(false)
      setSelectedAccount(null)
      setPinError('')
    },
    onError: (error: Error) => {
      setPinError(error.message)
    },
  })

  const handleDeleteClick = (id: string, name: string) => {
    setSelectedAccount({ id, name })
    setDeleteDialogOpen(true)
    setPinError('')
  }

  const handleDeleteConfirm = (pin: string) => {
    if (!selectedAccount) return
    setDeletingId(selectedAccount.id)
    setPinError('')
    deleteMutation.mutate({ id: selectedAccount.id, pin })
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Cloud className="h-6 w-6 text-blue-600" />
              </div>
              <h1 className="text-3xl font-bold">Cloudflare Accounts</h1>
            </div>
            <p className="text-muted-foreground ml-14">
              Manage your Cloudflare accounts and API keys
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/settings/templates">
              <Button variant="outline">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Button>
            </Link>
            <Link href="/accounts/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Account
              </Button>
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <AccountCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-red-500 text-center">Error: {error.message}</div>
            </CardContent>
          </Card>
        ) : accounts && accounts.length === 0 ? (
          <Card className="border-2 border-dashed">
            <CardContent className="pt-12 pb-12">
              <div className="text-center">
                <Cloud className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No accounts yet</h3>
                <p className="text-muted-foreground mb-6">Get started by adding your first Cloudflare account</p>
                <Link href="/accounts/new">
                  <Button size="lg">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Your First Account
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {accounts?.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                onDelete={() => handleDeleteClick(account.id, account.account_name)}
                isDeleting={deletingId === account.id}
              />
            ))}
          </div>
        )}

        {selectedAccount && (
          <DeleteConfirmDialog
            open={deleteDialogOpen}
            onOpenChange={(open) => {
              setDeleteDialogOpen(open)
              if (!open) {
                setSelectedAccount(null)
                setPinError('')
              }
            }}
            accountName={selectedAccount.name}
            onConfirm={handleDeleteConfirm}
            isDeleting={deletingId === selectedAccount.id}
            pinError={pinError}
          />
        )}
      </main>
    </div>
  )
}

