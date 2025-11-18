'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Plus, Edit2, Trash2, Loader2, Tag, FileText } from 'lucide-react'
import Link from 'next/link'
import { useBrandRules, BrandRule } from '@/lib/hooks/use-brand-rules'
import { useAccounts } from '@/lib/hooks/use-accounts'
import { useTemplates } from '@/lib/hooks/use-templates'

const brandRuleSchema = z.object({
  brand_name: z.string().min(1, 'Brand name is required'),
  cloudflare_account_id: z.string().uuid('Please select a Cloudflare account'),
  cpanel_template_id: z.string().uuid().optional().nullable(),
  is_active: z.boolean().default(true),
})

type BrandRuleFormData = z.infer<typeof brandRuleSchema>

async function fetchBrandRules(): Promise<BrandRule[]> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch('/api/brand-rules', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch brand rules')
  const data = await res.json()
  return data.brandRules || []
}

export default function BrandRulesPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const { data: brandRules, isLoading } = useBrandRules()
  const { data: accounts } = useAccounts()
  const { data: templates } = useTemplates()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<BrandRuleFormData>({
    resolver: zodResolver(brandRuleSchema),
    defaultValues: {
      is_active: true,
      cpanel_template_id: null,
    },
  })

  const createMutation = useMutation({
    mutationFn: async (data: BrandRuleFormData) => {
      const token = localStorage.getItem('auth_token')
      const res = await fetch('/api/brand-rules', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      })

      const result = await res.json()
      if (!res.ok) {
        throw new Error(result.error || 'Failed to create brand rule')
      }
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand-rules'] })
      reset()
      setShowForm(false)
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: BrandRuleFormData }) => {
      const token = localStorage.getItem('auth_token')
      const res = await fetch(`/api/brand-rules/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      })

      const result = await res.json()
      if (!res.ok) {
        throw new Error(result.error || 'Failed to update brand rule')
      }
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand-rules'] })
      reset()
      setEditingId(null)
      setShowForm(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = localStorage.getItem('auth_token')
      const res = await fetch(`/api/brand-rules/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (!res.ok) {
        const result = await res.json()
        throw new Error(result.error || 'Failed to delete brand rule')
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['brand-rules'] })
    },
  })

  const handleEdit = (rule: BrandRule) => {
    setValue('brand_name', rule.brand_name)
    setValue('cloudflare_account_id', rule.cloudflare_account_id)
    setValue('cpanel_template_id', rule.cpanel_template_id || null)
    setValue('is_active', rule.is_active)
    setEditingId(rule.id)
    setShowForm(true)
  }

  const handleCancel = () => {
    reset()
    setEditingId(null)
    setShowForm(false)
  }

  const onSubmit = (data: BrandRuleFormData) => {
    if (editingId) {
      updateMutation.mutate({ id: editingId, data })
    } else {
      createMutation.mutate(data)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen p-8">
        <p>Loading brand rules...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/settings/templates">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Templates
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Tag className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Brand Rules</h1>
              <p className="text-sm text-muted-foreground">
                Set up conditional rules for automatic account and template selection
              </p>
            </div>
          </div>
        </div>

        <Card className="border-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Brand Rules</CardTitle>
                <CardDescription>
                  When adding a domain, selecting a brand will automatically select the configured Cloudflare account and cPanel template
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Link href="/settings/logs">
                  <Button variant="outline" size="sm">
                    <FileText className="mr-2 h-4 w-4" />
                    Activity Logs
                  </Button>
                </Link>
                {!showForm && (
                  <Button
                    onClick={() => {
                      reset()
                      setEditingId(null)
                      setShowForm(true)
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Brand Rule
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {showForm && (
              <form onSubmit={handleSubmit(onSubmit)} className="mb-6 p-4 border rounded-lg space-y-4">
                <div>
                  <label htmlFor="brand_name" className="block text-sm font-medium mb-2">
                    Brand Name *
                  </label>
                  <Input
                    id="brand_name"
                    {...register('brand_name')}
                    placeholder="e.g., Brand A, Client X"
                  />
                  {errors.brand_name && (
                    <p className="text-sm text-red-500 mt-1">{errors.brand_name.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="cloudflare_account_id" className="block text-sm font-medium mb-2">
                    Cloudflare Account *
                  </label>
                  <select
                    id="cloudflare_account_id"
                    {...register('cloudflare_account_id')}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="">Select an account</option>
                    {accounts?.filter(acc => acc.is_active).map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.account_name} ({account.cf_email || 'No email'})
                      </option>
                    ))}
                  </select>
                  {errors.cloudflare_account_id && (
                    <p className="text-sm text-red-500 mt-1">{errors.cloudflare_account_id.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="cpanel_template_id" className="block text-sm font-medium mb-2">
                    cPanel Template (Optional)
                  </label>
                  <select
                    id="cpanel_template_id"
                    {...register('cpanel_template_id')}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="">None (no template)</option>
                    {templates?.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.template_name} ({template.server_ip})
                      </option>
                    ))}
                  </select>
                  {errors.cpanel_template_id && (
                    <p className="text-sm text-red-500 mt-1">{errors.cpanel_template_id.message}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    {...register('is_active')}
                    className="h-4 w-4"
                  />
                  <label htmlFor="is_active" className="text-sm">
                    Active (rule will be applied when adding domains)
                  </label>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancel}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    className="flex-1"
                  >
                    {(createMutation.isPending || updateMutation.isPending) ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : editingId ? (
                      'Update Rule'
                    ) : (
                      'Create Rule'
                    )}
                  </Button>
                </div>
              </form>
            )}

            {brandRules && brandRules.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No brand rules yet. Create your first rule to enable automatic selection.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {brandRules?.map((rule) => (
                  <div
                    key={rule.id}
                    className={`flex items-center justify-between p-4 border rounded-lg hover:bg-accent ${
                      !rule.is_active ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{rule.brand_name}</h3>
                        {!rule.is_active && (
                          <span className="text-xs text-muted-foreground">(Inactive)</span>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground mt-1">
                        <p>
                          Account: <span className="font-medium">{rule.cloudflare_accounts.account_name}</span>
                        </p>
                        {rule.cpanel_templates ? (
                          <p>
                            Template: <span className="font-medium">{rule.cpanel_templates.template_name}</span> ({rule.cpanel_templates.server_ip})
                          </p>
                        ) : (
                          <p className="text-muted-foreground">No template</p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(rule)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (confirm(`Delete brand rule "${rule.brand_name}"?`)) {
                            deleteMutation.mutate(rule.id)
                          }
                        }}
                        disabled={deleteMutation.isPending}
                      >
                        {deleteMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

