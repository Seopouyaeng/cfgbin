'use client'

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Copy, CheckCircle2, XCircle, Clock, Server, Globe, FileText, Check } from 'lucide-react'
import { Domain } from '@/lib/hooks/use-domains'
import { useState } from 'react'

interface DomainDetailModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  domain: Domain
}

function getStatusIcon(status: string) {
  switch (status) {
    case 'active':
      return <CheckCircle2 className="h-5 w-5 text-green-500" />
    case 'pending':
      return <Clock className="h-5 w-5 text-yellow-500" />
    case 'error':
      return <XCircle className="h-5 w-5 text-red-500" />
    default:
      return <Clock className="h-5 w-5 text-gray-400" />
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'active':
      return <Badge variant="success">Active</Badge>
    case 'pending':
      return <Badge variant="warning">Pending</Badge>
    case 'error':
      return <Badge variant="destructive">Error</Badge>
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

export function DomainDetailModal({ open, onOpenChange, domain }: DomainDetailModalProps) {
  const [copied, setCopied] = useState<string | null>(null)

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(type)
      setTimeout(() => setCopied(null), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} size="xl">
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <Globe className="h-6 w-6 text-green-600" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-xl">{domain.domain_name}</DialogTitle>
              <DialogDescription>
                {domain.cloudflare_accounts.account_name}
                {domain.cloudflare_accounts.cf_email && (
                  <span className="ml-2 text-xs">({domain.cloudflare_accounts.cf_email})</span>
                )}
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              {getStatusBadge(domain.status)}
              {getStatusIcon(domain.status)}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* Domain Name */}
          <div className="p-3 bg-muted rounded-md">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-muted-foreground">Domain Name</label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyToClipboard(domain.domain_name, 'domain')}
                className="h-6 w-6 p-0"
              >
                {copied === 'domain' ? (
                  <Check className="h-3 w-3 text-green-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </Button>
            </div>
            <p className="font-mono text-sm">{domain.domain_name}</p>
          </div>

          {/* Cloudflare Account */}
          <div className="p-3 bg-muted rounded-md">
            <label className="text-sm font-medium text-muted-foreground block mb-2">Cloudflare Account</label>
            <p className="text-sm">{domain.cloudflare_accounts.account_name}</p>
            {domain.cloudflare_accounts.cf_email && (
              <p className="text-xs text-muted-foreground mt-1">{domain.cloudflare_accounts.cf_email}</p>
            )}
          </div>

          {/* Status */}
          <div className="p-3 bg-muted rounded-md">
            <label className="text-sm font-medium text-muted-foreground block mb-2">Status</label>
            <div className="flex items-center gap-2">
              {getStatusBadge(domain.status)}
              {getStatusIcon(domain.status)}
            </div>
          </div>

          {/* Zone ID */}
          <div className="p-3 bg-muted rounded-md">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-muted-foreground">Zone ID</label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyToClipboard(domain.cf_zone_id, 'zone')}
                className="h-6 w-6 p-0"
              >
                {copied === 'zone' ? (
                  <Check className="h-3 w-3 text-green-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </Button>
            </div>
            <p className="font-mono text-xs break-all">{domain.cf_zone_id}</p>
          </div>

          {/* Nameservers */}
          {domain.nameservers && domain.nameservers.length > 0 && (
            <div className="p-3 bg-muted rounded-md">
              <div className="flex items-center gap-2 mb-2">
                <Server className="h-4 w-4 text-muted-foreground" />
                <label className="text-sm font-medium text-muted-foreground">Nameservers</label>
              </div>
              <div className="space-y-2">
                {domain.nameservers.map((ns, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-background rounded border">
                    <p className="font-mono text-xs flex-1">{ns}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(ns, `ns-${idx}`)}
                      className="h-6 w-6 p-0"
                    >
                      {copied === `ns-${idx}` ? (
                        <Check className="h-3 w-3 text-green-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* cPanel IP */}
          {domain.cpanel_ip && (
            <div className="p-3 bg-muted rounded-md">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-muted-foreground">cPanel Server IP</label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(domain.cpanel_ip!, 'ip')}
                  className="h-6 w-6 p-0"
                >
                  {copied === 'ip' ? (
                    <Check className="h-3 w-3 text-green-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              </div>
              <p className="font-mono text-sm">{domain.cpanel_ip}</p>
            </div>
          )}

          {/* Note */}
          {domain.note && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="h-4 w-4 text-blue-900" />
                <label className="text-sm font-medium text-blue-900">Note</label>
              </div>
              <p className="text-sm text-blue-800">{domain.note}</p>
            </div>
          )}

          {/* Created At */}
          <div className="p-3 bg-muted rounded-md">
            <label className="text-sm font-medium text-muted-foreground block mb-2">Created At</label>
            <p className="text-xs text-muted-foreground">
              {new Date(domain.created_at).toLocaleString()}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

