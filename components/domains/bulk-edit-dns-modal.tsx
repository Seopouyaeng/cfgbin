'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2, CheckCircle2, XCircle, Globe } from 'lucide-react'
import { Domain } from '@/lib/hooks/use-domains'

interface BulkEditDNSModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDomains: Domain[]
  onSuccess?: () => void
}

interface BulkEditResult {
  domainId: string
  domainName: string
  success: boolean
  error?: string
}

export function BulkEditDNSModal({
  open,
  onOpenChange,
  selectedDomains,
  onSuccess
}: BulkEditDNSModalProps) {
  const [step, setStep] = useState<'form' | 'processing' | 'results'>('form')
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const [recordType, setRecordType] = useState('A')
  const [recordName, setRecordName] = useState('@')
  const [content, setContent] = useState('')
  const [results, setResults] = useState<BulkEditResult[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!open) {
      setStep('form')
      setPin('')
      setPinError('')
      setRecordType('A')
      setRecordName('@')
      setContent('')
      setResults([])
    }
  }, [open])

  const handleSubmit = async () => {
    // Validate PIN
    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
      setPinError('PIN must be 6 digits')
      return
    }

    // Validate content
    if (!content || content.trim() === '') {
      setPinError('Content is required')
      return
    }

    setPinError('')
    setIsSubmitting(true)
    setStep('processing')

    try {
      const token = localStorage.getItem('auth_token')
      const response = await fetch('/api/domains/bulk-edit-dns', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          domainIds: selectedDomains.map(d => d.id),
          recordType,
          recordName,
          updates: {
            content: content.trim(),
            ttl: 1, // Auto TTL
            proxied: true, // Proxy enabled by default
          },
          pin,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setPinError(data.error || 'Failed to update DNS records')
        setStep('form')
        setIsSubmitting(false)
        return
      }

      setResults(data.results || [])
      setStep('results')
    } catch (error: any) {
      setPinError(error.message || 'An error occurred')
      setStep('form')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    if (step === 'results' && onSuccess) {
      onSuccess()
    }
    onOpenChange(false)
  }

  const isPinValid = pin.length === 6 && /^\d{6}$/.test(pin)
  const canSubmit = isPinValid && content.trim() !== '' && !isSubmitting

  const successCount = results.filter(r => r.success).length
  const failCount = results.filter(r => !r.success).length

  return (
    <Dialog open={open} onOpenChange={handleClose} size="xl">
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-100 rounded-full">
              <Globe className="h-5 w-5 text-blue-600" />
            </div>
            <DialogTitle>Bulk Edit DNS Records</DialogTitle>
          </div>
          <DialogDescription>
            Update DNS records for {selectedDomains.length} selected domain{selectedDomains.length > 1 ? 's' : ''}
          </DialogDescription>
        </DialogHeader>

        {step === 'form' && (
          <div className="space-y-4 my-4">
            {/* Selected Domains List */}
            <div className="p-3 bg-muted rounded-md">
              <p className="text-sm font-medium mb-2">Selected Domains:</p>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {selectedDomains.map((domain) => (
                  <div key={domain.id} className="text-sm font-mono text-muted-foreground">
                    • {domain.domain_name}
                  </div>
                ))}
              </div>
            </div>

            {/* Record Selection */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Record Type</label>
                <select
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="A">A</option>
                  <option value="AAAA">AAAA</option>
                  <option value="CNAME">CNAME</option>
                  <option value="MX">MX</option>
                  <option value="TXT">TXT</option>
                  <option value="NS">NS</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Record Name</label>
                <Input
                  value={recordName}
                  onChange={(e) => setRecordName(e.target.value)}
                  placeholder="@ or subdomain"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Use @ for root domain
                </p>
              </div>
            </div>

            {/* Content Field */}
            <div className="pt-2 border-t">
              <label className="block text-sm font-medium mb-2">Content</label>
              <Input
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="IP address or target"
              />
              <p className="text-xs text-muted-foreground mt-1">
                TTL: Auto | Proxy: Enabled
              </p>
            </div>

            {/* PIN Input */}
            <div className="pt-2 border-t">
              <label className="block text-sm font-medium mb-2">
                Enter your PIN to confirm:
              </label>
              <Input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="font-mono text-center text-lg tracking-widest"
                maxLength={6}
              />
              {pinError && (
                <p className="text-sm text-red-600 mt-1">{pinError}</p>
              )}
            </div>
          </div>
        )}

        {step === 'processing' && (
          <div className="py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-sm text-muted-foreground">
              Updating DNS records for {selectedDomains.length} domain{selectedDomains.length > 1 ? 's' : ''}...
            </p>
          </div>
        )}

        {step === 'results' && (
          <div className="space-y-4 my-4">
            <div className="p-4 bg-muted rounded-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold">Summary:</span>
                <div className="flex gap-4 text-sm">
                  <span className="text-green-600">
                    ✓ {successCount} succeeded
                  </span>
                  {failCount > 0 && (
                    <span className="text-red-600">
                      ✗ {failCount} failed
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {results.map((result) => (
                <div
                  key={result.domainId}
                  className={`p-3 rounded-md border ${
                    result.success
                      ? 'bg-green-50 border-green-200'
                      : 'bg-red-50 border-red-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {result.success ? (
                      <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${
                        result.success ? 'text-green-900' : 'text-red-900'
                      }`}>
                        {result.domainName}
                      </p>
                      {result.error && (
                        <p className="text-xs text-red-700 mt-1">{result.error}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <DialogFooter>
          {step === 'form' && (
            <>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={!canSubmit}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  'Update DNS Records'
                )}
              </Button>
            </>
          )}
          {step === 'results' && (
            <Button onClick={handleClose}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

