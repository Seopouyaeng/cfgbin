'use client'

import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

const accountSchema = z.object({
  account_name: z.string().min(1, 'Account name is required'),
  cf_email: z.string().email('Invalid email address').optional().or(z.literal('')).or(z.null()),
  cf_api_key: z.string().min(1, 'API key is required'),
  cf_account_id: z.string().optional(),
})

type AccountFormData = z.infer<typeof accountSchema>

export default function NewAccountPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AccountFormData>({
    resolver: zodResolver(accountSchema),
  })

  const onSubmit = async (data: AccountFormData) => {
    setIsSubmitting(true)
    setError(null)

    try {
      const token = localStorage.getItem('auth_token')
      
      // Clean API key before sending (remove any whitespace)
      const cleanedData = {
        ...data,
        cf_api_key: data.cf_api_key.trim().replace(/\s+/g, ''),
        cf_email: data.cf_email && data.cf_email.trim() !== '' ? data.cf_email.trim() : null,
      }
      
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(cleanedData),
      })

      const result = await res.json()

      if (!res.ok) {
        // Show detailed error message, replace \n with <br> for display
        const errorMsg = result.error || 'Failed to create account'
        throw new Error(errorMsg)
      }

      // Invalidate accounts query to refresh the list
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      router.push('/accounts')
    } catch (err: any) {
      setError(err.message || 'Failed to create account')
    } finally {
      setIsSubmitting(false)
    }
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
            <CardTitle>Add Cloudflare Account</CardTitle>
            <CardDescription>
              Add a new Cloudflare account to manage domains
            </CardDescription>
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
                  Cloudflare Email (Optional - Recommended)
                </label>
                <Input
                  id="cf_email"
                  type="email"
                  {...register('cf_email')}
                  placeholder="email@example.com (untuk identifikasi akun)"
                />
                {errors.cf_email && (
                  <p className="text-sm text-red-500 mt-1">{errors.cf_email.message}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  <strong>Rekomendasi:</strong> Isi dengan email Cloudflare Anda untuk identifikasi akun.
                  <br />
                  <strong>Untuk API Token:</strong> Email tidak digunakan untuk authentication, hanya untuk reference.
                  <br />
                  <strong>Untuk Global API Key:</strong> Email wajib diisi untuk authentication.
                </p>
              </div>

              <div>
                <label htmlFor="cf_api_key" className="block text-sm font-medium mb-2">
                  Cloudflare API Key *
                </label>
                <Input
                  id="cf_api_key"
                  type="password"
                  {...register('cf_api_key')}
                  placeholder="Your Cloudflare API Key"
                />
                {errors.cf_api_key && (
                  <p className="text-sm text-red-500 mt-1">{errors.cf_api_key.message}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  Get your API key from{' '}
                  <a
                    href="https://dash.cloudflare.com/profile/api-tokens"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline"
                  >
                    Cloudflare Dashboard
                  </a>
                </p>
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
                {errors.cf_account_id && (
                  <p className="text-sm text-red-500 mt-1">{errors.cf_account_id.message}</p>
                )}
              </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>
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
                      Creating...
                    </>
                  ) : (
                    'Create Account'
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

