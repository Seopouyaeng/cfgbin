'use client'

import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Navbar } from '@/components/layout/navbar'
import { ArrowLeft, Loader2, Copy, Check, Settings, Globe } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { useTemplates } from '@/lib/hooks/use-templates'
import { useAccounts } from '@/lib/hooks/use-accounts'
import { useBrandRules } from '@/lib/hooks/use-brand-rules'

// Component untuk menampilkan nameserver dengan copy button
function NameserverItem({ nameserver }: { nameserver: string }) {
  const [copied, setCopied] = useState(false)

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(nameserver)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  return (
    <div className="flex items-center gap-2 p-2 bg-white rounded border">
      <code className="flex-1 text-sm font-mono text-gray-800">{nameserver}</code>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={copyToClipboard}
        className="shrink-0"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 mr-1" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3 w-3 mr-1" />
            Copy
          </>
        )}
      </Button>
    </div>
  )
}

const domainSchema = z.object({
  brand_id: z.string().uuid().optional().nullable(),
  domain_name: z.string().min(1, 'Domain name is required').regex(
    /^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i,
    'Invalid domain format'
  ),
  cloudflare_account_id: z.string().uuid('Please select a Cloudflare account'),
  cpanel_mode: z.enum(['none', 'template', 'custom']).default('none'),
  cpanel_template_id: z.string().uuid().optional(),
  cpanel_ip: z.string().optional().refine(
    (val) => !val || /^(\d{1,3}\.){3}\d{1,3}$/.test(val),
    'Invalid IP address format'
  ),
  note: z.string().optional(),
})

type DomainFormData = z.infer<typeof domainSchema>

export default function NewDomainPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successData, setSuccessData] = useState<{ domain: string; nameservers: string[] } | null>(null)
  const [showCustomFields, setShowCustomFields] = useState(false)

  const { data: accounts, isLoading: accountsLoading } = useAccounts()

  const { data: templates, isLoading: templatesLoading } = useTemplates()

  const { data: brandRules } = useBrandRules()

  // Function to remove numbers from brand name for display
  const removeNumbersFromBrandName = (name: string): string => {
    // Remove leading numbers and spaces, and trailing numbers with spaces
    // Examples: "Brand 1" -> "Brand", "1 Brand" -> "Brand", "Brand 10" -> "Brand"
    return name.replace(/^\d+\s*|\s*\d+$/g, '').trim() || name
  }

  // Sort brand rules by number in name (natural number sorting: 1, 2, 3, ..., 10, 11, 12, ...)
  const sortedBrandRules = brandRules ? [...brandRules].sort((a, b) => {
    // Extract first number from brand names (handles "Brand 1", "1", "Brand 10", etc.)
    const extractNumber = (name: string): number | null => {
      const match = name.match(/\d+/)
      return match ? parseInt(match[0], 10) : null
    }
    
    const numA = extractNumber(a.brand_name)
    const numB = extractNumber(b.brand_name)
    
    // If both have numbers, sort by number (natural sorting: 1, 2, 3, 10, 11, 12)
    if (numA !== null && numB !== null) {
      return numA - numB
    }
    
    // If only one has number, put the one with number first
    if (numA !== null) return -1
    if (numB !== null) return 1
    
    // If neither has number, sort alphabetically
    return a.brand_name.localeCompare(b.brand_name)
  }) : []

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<DomainFormData>({
    resolver: zodResolver(domainSchema),
    defaultValues: {
      cpanel_mode: 'none',
    },
  })

  // Function to extract domain from URL
  const extractDomain = (input: string): string => {
    if (!input) return input
    
    // Remove whitespace
    let cleaned = input.trim()
    
    // Check if input looks like a URL (contains protocol or path)
    const looksLikeUrl = /^(https?:\/\/|\/\/)/i.test(cleaned) || cleaned.includes('/') || cleaned.includes('?') || cleaned.includes('#')
    
    if (!looksLikeUrl) {
      // If it doesn't look like a URL, just return cleaned (lowercase)
      return cleaned.toLowerCase()
    }
    
    // If it looks like a URL, extract domain
    try {
      // Add protocol if missing (for URL parsing)
      if (!cleaned.match(/^https?:\/\//i)) {
        cleaned = 'https://' + cleaned
      }
      
      const url = new URL(cleaned)
      let domain = url.hostname
      
      // Remove www. prefix if present
      domain = domain.replace(/^www\./i, '')
      
      return domain.toLowerCase()
    } catch (e) {
      // If URL parsing fails, try simple regex extraction
      // Match domain pattern: subdomain.domain.tld
      const domainMatch = cleaned.match(/(?:https?:\/\/)?(?:www\.)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,})/i)
      if (domainMatch) {
        return domainMatch[1].toLowerCase()
      }
      
      // If no match, return cleaned input (lowercase)
      return cleaned.toLowerCase()
    }
  }

  // Handle domain name input change - only extract if it looks like a URL
  const handleDomainNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    const extracted = extractDomain(value)
    setValue('domain_name', extracted, { shouldValidate: true })
  }

  // Handle paste event - always extract domain from pasted content
  const handleDomainNamePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pastedText = e.clipboardData.getData('text')
    const extracted = extractDomain(pastedText)
    setValue('domain_name', extracted, { shouldValidate: true })
  }

  const selectedTemplateId = watch('cpanel_template_id')
  const selectedMode = watch('cpanel_mode') || 'none'
  const selectedBrandId = watch('brand_id')

  // Auto-select account, template, and note when brand is selected
  const handleBrandChange = (brandId: string | null) => {
    if (brandId && sortedBrandRules) {
      const selectedBrand = sortedBrandRules.find(rule => rule.id === brandId && rule.is_active)
      if (selectedBrand) {
        setValue('cloudflare_account_id', selectedBrand.cloudflare_account_id, { shouldValidate: true })
        // Auto-fill note with brand name (without numbers)
        const brandNameWithoutNumbers = removeNumbersFromBrandName(selectedBrand.brand_name)
        setValue('note', brandNameWithoutNumbers)
        if (selectedBrand.cpanel_template_id) {
          setValue('cpanel_mode', 'template')
          setValue('cpanel_template_id', selectedBrand.cpanel_template_id)
        } else {
          setValue('cpanel_mode', 'none')
          setValue('cpanel_template_id', undefined)
        }
      }
    } else {
      // Clear note when brand is deselected
      setValue('note', '')
      // If no brand selected and custom fields are hidden, user must select manually
      if (!showCustomFields) {
        setValue('cloudflare_account_id', '', { shouldValidate: false })
      }
    }
  }

  const createDomainMutation = useMutation({
    mutationFn: async (data: DomainFormData) => {
      const token = localStorage.getItem('auth_token')
      
      // Determine cPanel IP based on mode
      let cpanel_ip: string | undefined = undefined
      if (data.cpanel_mode === 'template' && data.cpanel_template_id) {
        const template = templates?.find(t => t.id === data.cpanel_template_id)
        if (template) {
          cpanel_ip = template.server_ip
          console.log('Using template IP:', { templateName: template.template_name, ip: cpanel_ip })
        } else {
          console.warn('Template not found:', data.cpanel_template_id)
        }
      } else if (data.cpanel_mode === 'custom' && data.cpanel_ip) {
        cpanel_ip = data.cpanel_ip
        console.log('Using custom IP:', cpanel_ip)
      } else {
        console.log('No cPanel IP - mode:', data.cpanel_mode)
      }

      const res = await fetch('/api/domains', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          domain_name: data.domain_name,
          cloudflare_account_id: data.cloudflare_account_id,
          cpanel_ip: cpanel_ip || null, // Explicitly set to null if undefined
          note: data.note || null,
        }),
      })

      const result = await res.json()
      if (!res.ok) {
        throw new Error(result.error || 'Failed to create domain')
      }
      return result
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['domains'] })
      // Show nameservers before redirecting
      if (data.domain && data.domain.nameservers && data.domain.nameservers.length > 0) {
        setSuccessData({
          domain: data.domain.domain_name,
          nameservers: data.domain.nameservers,
        })
      } else {
        router.push('/domains')
      }
    },
  })

  const onSubmit = async (data: DomainFormData) => {
    setIsSubmitting(true)
    setError(null)

    try {
      await createDomainMutation.mutateAsync(data)
    } catch (err: any) {
      setError(err.message || 'Failed to create domain')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (accountsLoading) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <p>Loading accounts...</p>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/domains">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Globe className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Add Domain</h1>
              <p className="text-sm text-muted-foreground">Add a new domain to Cloudflare</p>
            </div>
          </div>
        </div>

        <Card className="border-2">
          <CardHeader>
            <CardTitle>Domain Configuration</CardTitle>
            <CardDescription>
              Add a new domain and automatically configure DNS records
            </CardDescription>
          </CardHeader>
          <CardContent>
            {successData ? (
              <div className="p-4 bg-green-50 border border-green-200 rounded-md">
                <h3 className="text-lg font-semibold text-green-800 mb-2">
                  Domain berhasil ditambahkan!
                </h3>
                <p className="text-sm text-green-700 mb-3">
                  Silakan update nameserver di registrar domain Anda dengan nameserver berikut:
                </p>
                <div className="space-y-2 mb-4">
                  {successData.nameservers.map((ns, index) => (
                    <NameserverItem key={index} nameserver={ns} />
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={() => {
                      setSuccessData(null)
                      router.push('/domains')
                    }}
                    className="flex-1"
                  >
                    Selesai
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <input type="hidden" {...register('cpanel_mode')} />
                
                {/* Brand Selection */}
                {sortedBrandRules && sortedBrandRules.length > 0 && (
                  <div>
                    <label htmlFor="brand_id" className="block text-sm font-medium mb-2">
                      Brand (Optional - Auto-selects account & template)
                    </label>
                    <select
                      id="brand_id"
                      {...register('brand_id')}
                      onChange={(e) => {
                        const brandId = e.target.value || null
                        setValue('brand_id', brandId)
                        handleBrandChange(brandId)
                      }}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <option value="">None (manual selection)</option>
                      {sortedBrandRules.map((rule) => (
                        <option key={rule.id} value={rule.id}>
                          {removeNumbersFromBrandName(rule.brand_name)}
                          {!rule.is_active && ' (Inactive)'}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">
                      Select a brand to automatically fill Cloudflare account and template
                    </p>
                    
                    {/* Brand Information Display */}
                    {selectedBrandId && brandRules && (() => {
                      const selectedBrand = brandRules.find(rule => rule.id === selectedBrandId && rule.is_active)
                      if (selectedBrand) {
                        return (
                          <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-md">
                            <p className="text-sm font-semibold text-blue-900 mb-2">Brand Configuration:</p>
                            <div className="space-y-1 text-xs text-blue-800">
                              <div>
                                <span className="font-medium">Account:</span>{' '}
                                {selectedBrand.cloudflare_accounts 
                                  ? `${selectedBrand.cloudflare_accounts.account_name}${selectedBrand.cloudflare_accounts.cf_email ? ` (${selectedBrand.cloudflare_accounts.cf_email})` : ''}` 
                                  : 'Not found'}
                              </div>
                              {selectedBrand.cpanel_templates ? (
                                <div>
                                  <span className="font-medium">Template:</span>{' '}
                                  {selectedBrand.cpanel_templates.template_name} ({selectedBrand.cpanel_templates.server_ip})
                                </div>
                              ) : (
                                <div>
                                  <span className="font-medium">Template:</span> None
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      }
                      return null
                    })()}
                  </div>
                )}

                <div>
                  <label htmlFor="domain_name" className="block text-sm font-medium mb-2">
                    Domain Name *
                  </label>
                  <Input
                    id="domain_name"
                    {...register('domain_name')}
                    placeholder="example.com or https://example.com"
                    onChange={handleDomainNameChange}
                    onPaste={handleDomainNamePaste}
                  />
                  {errors.domain_name && (
                    <p className="text-sm text-red-500 mt-1">{errors.domain_name.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    You can paste a full URL (e.g., https://domain.com/) and it will be automatically extracted
                  </p>
                </div>

                {/* Custom Fields Toggle Button */}
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCustomFields(!showCustomFields)}
                  >
                    {showCustomFields ? 'Hide' : 'Custom'} Settings
                  </Button>
                </div>

                {/* Custom Fields - Hidden by default */}
                {showCustomFields && (
                  <>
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
                      {accounts && accounts.length === 0 && (
                        <p className="text-sm text-muted-foreground mt-1">
                          No active accounts. <Link href="/accounts/new" className="text-primary underline">Add one first</Link>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        cPanel Server IP (Optional)
                      </label>
                      
                      <div className="space-y-3">
                        {/* Mode Selection */}
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant={selectedMode === 'none' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => {
                              setValue('cpanel_mode', 'none')
                            }}
                          >
                            None
                          </Button>
                          <Button
                            type="button"
                            variant={selectedMode === 'template' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => {
                              setValue('cpanel_mode', 'template')
                            }}
                          >
                            Use Template
                          </Button>
                          <Button
                            type="button"
                            variant={selectedMode === 'custom' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => {
                              setValue('cpanel_mode', 'custom')
                            }}
                          >
                            Custom IP
                          </Button>
                        </div>

                        {/* Template Selection */}
                        {selectedMode === 'template' && (
                          <div>
                            <select
                              {...register('cpanel_template_id')}
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              <option value="">Select a template</option>
                              {templates?.map((template) => (
                                <option key={template.id} value={template.id}>
                                  {template.template_name} ({template.server_ip})
                                  {template.is_default && ' - Default'}
                                </option>
                              ))}
                            </select>
                            {templates && templates.length === 0 && (
                              <div className="p-3 bg-blue-50 border border-blue-200 rounded-md mt-2">
                                <p className="text-sm text-blue-700 mb-2">
                                  No templates available.
                                </p>
                                <Link href="/settings/templates">
                                  <Button variant="outline" size="sm" className="w-full">
                                    <Settings className="mr-2 h-4 w-4" />
                                    Go to Settings to Create Template
                                  </Button>
                                </Link>
                              </div>
                            )}
                            {errors.cpanel_template_id && (
                              <p className="text-sm text-red-500 mt-1">{errors.cpanel_template_id.message}</p>
                            )}
                          </div>
                        )}

                        {/* Custom IP Input */}
                        {selectedMode === 'custom' && (
                          <div>
                            <Input
                              {...register('cpanel_ip')}
                              placeholder="192.168.1.1"
                            />
                            {errors.cpanel_ip && (
                              <p className="text-sm text-red-500 mt-1">{errors.cpanel_ip.message}</p>
                            )}
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground mt-2">
                        If provided, will automatically create A record (@) and CNAME (www) pointing to this IP
                      </p>
                    </div>
                  </>
                )}

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}

                <div>
                  <label htmlFor="note" className="block text-sm font-medium mb-2">
                    Note (Optional)
                  </label>
                  <textarea
                    id="note"
                    {...register('note')}
                    placeholder="Add a note or description for this domain..."
                    className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    rows={3}
                  />
                  {errors.note && (
                    <p className="text-sm text-red-500 mt-1">{errors.note.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    This note will be visible in the domains list
                  </p>
                </div>

                <div className="flex gap-2">
                  <Link href="/domains" className="flex-1">
                    <Button type="button" variant="outline" className="w-full">
                      Cancel
                    </Button>
                  </Link>
                  <Button type="submit" disabled={isSubmitting || !accounts || accounts.length === 0} className="flex-1">
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Adding Domain...
                      </>
                    ) : (
                      'Add Domain'
                    )}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
