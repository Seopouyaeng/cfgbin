'use client'

import { useRouter, useParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

const accountSchema = z.object({
  account_name: z.string().min(1, 'Account name is required'),
  cf_email: z.string().email('Invalid email address'),
  cf_api_key: z.string().optional(),
  cf_account_id: z.string().optional(),
  is_active: z.boolean(),
})

type AccountFormData = z.infer<typeof accountSchema>

interface CloudflareAccount {
  id: string
  account_name: string
  cf_email: string
  cf_account_id: string | null
  is_active: boolean
}

async function fetchAccount(id: string): Promise<CloudflareAccount> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch(`/api/accounts/${id}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch account')
  const data = await res.json()
  return data.account
}

async function updateAccount(id: string, data: Partial<AccountFormData>): Promise<CloudflareAccount> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch(`/api/accounts/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Failed to update account')
  }
  const result = await res.json()
  return result.account
}

export default function EditAccountPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const queryClient = useQueryClient()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { data: account, isLoading } = useQuery({
    queryKey: ['account', id],
    queryFn: () => fetchAccount(id),
  })

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<AccountFormData>({
    resolver: zodResolver(accountSchema),
    values: account
      ? {
          account_name: account.account_name,
          cf_email: account.cf_email,
          cf_api_key: '',
          cf_account_id: account.cf_account_id || '',
          is_active: account.is_active,
        }
      : undefined,
  })

  const updateMutation = useMutation({
    mutationFn: (data: Partial<AccountFormData>) => updateAccount(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['account', id] })
      router.push('/accounts')
    },
  })

  const onSubmit = async (data: AccountFormData) => {
    setIsSubmitting(true)
    setError(null)

    try {
      // Only send fields that changed, and only send API key if provided
      const updateData: Partial<AccountFormData> = {
        account_name: data.account_name,
        cf_email: data.cf_email,
        cf_account_id: data.cf_account_id || undefined,
        is_active: data.is_active,
      }

      if (data.cf_api_key && data.cf_api_key.trim() !== '') {
        updateData.cf_api_key = data.cf_api_key
      }

      updateMutation.mutate(updateData)
    } catch (err: any) {
      setError(err.message || 'Failed to update account')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen p-8">
        <div className="max-w-2xl mx-auto">
          <p>Loading account...</p>
        </div>
      </div>
    )
  }

  if (!account) {
    return (
      <div className="min-h-screen p-8">
        <div className="max-w-2xl mx-auto">
          <p>Account not found</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-2xl mx-auto">
        <Link href="/accounts">
          <Button variant="ghost" className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Accounts
          </Button>
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>Edit Cloudflare Account</CardTitle>
            <CardDescription>Update account information</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label htmlFor="account_name" className="block text-sm font-medium mb-2">
                  Account Name *
                </label>
                <Input
                  id="account_name"
                  {...register('account_name')}
                  placeholder="My Cloudflare Account"
                />
                {errors.account_name && (
                  <p className="text-sm text-red-500 mt-1">{errors.account_name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="cf_email" className="block text-sm font-medium mb-2">
                  Cloudflare Email *
                </label>
                <Input
                  id="cf_email"
                  type="email"
                  {...register('cf_email')}
                  placeholder="user@example.com"
                />
                {errors.cf_email && (
                  <p className="text-sm text-red-500 mt-1">{errors.cf_email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="cf_api_key" className="block text-sm font-medium mb-2">
                  Cloudflare API Key (Leave empty to keep current)
                </label>
                <Input
                  id="cf_api_key"
                  type="password"
                  {...register('cf_api_key')}
                  placeholder="Leave empty to keep current API key"
                />
                {errors.cf_api_key && (
                  <p className="text-sm text-red-500 mt-1">{errors.cf_api_key.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="cf_account_id" className="block text-sm font-medium mb-2">
                  Cloudflare Account ID (Optional)
                </label>
                <Input
                  id="cf_account_id"
                  {...register('cf_account_id')}
                  placeholder="Account ID (optional)"
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_active"
                  {...register('is_active')}
                  className="h-4 w-4"
                />
                <label htmlFor="is_active" className="text-sm font-medium">
                  Active
                </label>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}

              <div className="flex gap-2">
                <Link href="/accounts" className="flex-1">
                  <Button type="button" variant="outline" className="w-full">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" disabled={isSubmitting} className="flex-1">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    'Update Account'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

