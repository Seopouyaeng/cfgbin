import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Trash2, RefreshCw, CheckCircle2, XCircle, Clock, Loader2, Globe, Server, FileText, Copy, CheckSquare, Square } from 'lucide-react'
import { Domain } from '@/lib/hooks/use-domains'
import { useState } from 'react'

interface DomainCardProps {
  domain: Domain
  onDelete: (id: string, name: string) => void
  onRefresh: (id: string) => void
  onCardClick?: (domain: Domain) => void
  isDeleting?: boolean
  isRefreshing?: boolean
  isSelectMode?: boolean
  isSelected?: boolean
  onToggleSelect?: (id: string) => void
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

export function DomainCard({ domain, onDelete, onRefresh, onCardClick, isDeleting, isRefreshing, isSelectMode = false, isSelected = false, onToggleSelect }: DomainCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [copied, setCopied] = useState(false)

  const copyDomainName = async (e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card click
    try {
      await navigator.clipboard.writeText(domain.domain_name)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const handleCardClick = (e: React.MouseEvent) => {
    // Don't trigger if clicking on buttons or copy icon
    const target = e.target as HTMLElement
    const clickedButton = target.closest('button')
    if (clickedButton) {
      // If clicking the select checkbox button, let it handle the event
      if (isSelectMode && clickedButton.type === 'button') {
        return
      }
      // For other buttons, don't trigger card click
      return
    }
    
    // In select mode, clicking the card should toggle selection
    if (isSelectMode && onToggleSelect) {
      onToggleSelect(domain.id)
      return
    }
    
    onCardClick?.(domain)
  }

  const handleButtonClick = (e: React.MouseEvent, callback: () => void) => {
    e.stopPropagation()
    callback()
  }

  // Truncate email if too long
  const truncateEmail = (email: string, maxLength: number = 20) => {
    if (email.length <= maxLength) return email
    return email.substring(0, maxLength - 3) + '...'
  }

  return (
    <Card 
      className={`hover:shadow-md transition-shadow border relative group ${
        (onCardClick || isSelectMode) ? 'cursor-pointer' : ''
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleCardClick}
    >
      <CardHeader className="pb-2 px-4 pt-4">
        <div className="flex items-start gap-2">
          {isSelectMode ? (
            <button
              onClick={(e) => {
                e.stopPropagation()
                e.preventDefault()
                if (onToggleSelect) {
                  onToggleSelect(domain.id)
                }
              }}
              onMouseDown={(e) => {
                e.stopPropagation()
              }}
              className={`p-1.5 rounded shrink-0 border-2 transition-colors ${
                isSelected
                  ? 'bg-primary border-primary text-white'
                  : 'bg-white border-gray-300 hover:border-primary'
              }`}
              type="button"
            >
              {isSelected ? (
                <CheckSquare className="h-4 w-4" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
          ) : (
            <div className="p-1.5 bg-green-100 rounded shrink-0">
              <Globe className="h-4 w-4 text-green-600" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <CardTitle className="text-base truncate">{domain.domain_name}</CardTitle>
              <button
                onClick={copyDomainName}
                className="shrink-0 p-0.5 hover:bg-muted rounded transition-colors"
                title="Copy domain name"
              >
                {copied ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>
            </div>
            <CardDescription className="text-xs truncate">
              {domain.cloudflare_accounts.account_name}
              {domain.cloudflare_accounts.cf_email && (
                <span className="ml-1.5 text-muted-foreground">
                  ({truncateEmail(domain.cloudflare_accounts.cf_email)})
                </span>
              )}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0 px-4 pb-4 space-y-2">
        {domain.nameservers && domain.nameservers.length > 0 && (
          <div className="p-1.5 bg-muted rounded text-xs">
            <p className="text-xs font-medium text-muted-foreground mb-0.5 flex items-center gap-1">
              <Server className="h-3 w-3" />
              NS
            </p>
            <p className="font-mono truncate text-xs">{domain.nameservers[0]}</p>
          </div>
        )}

        <div className="flex gap-1.5 text-xs">
          {domain.cpanel_ip && (
            <div className="px-1.5 py-0.5 bg-muted rounded text-xs">
              <span className="text-muted-foreground">IP: </span>
              <span className="font-mono">{domain.cpanel_ip}</span>
            </div>
          )}
          {domain.note && (
            <div className="px-1.5 py-0.5 bg-blue-50 border border-blue-200 rounded text-xs flex-1 min-w-0">
              <span className="text-blue-900 truncate block">{domain.note}</span>
            </div>
          )}
        </div>

        {/* Action buttons and status icon */}
        <div className="flex items-center justify-between pt-1">
          {/* Action buttons - visible on hover */}
          <div className={`flex items-center gap-1.5 transition-opacity duration-200 ${
            isHovered ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}>
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => handleButtonClick(e, () => onRefresh(domain.id))}
              disabled={isRefreshing}
              className="h-7 w-7 p-0"
              title="Refresh"
            >
              {isRefreshing ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={(e) => handleButtonClick(e, () => onDelete(domain.id, domain.domain_name))}
              disabled={isDeleting}
              className="h-7 w-7 p-0"
              title="Delete"
            >
              {isDeleting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="h-3 w-3" />
              )}
            </Button>
          </div>
          {/* Status icon - bottom right, always visible */}
          <div className="shrink-0">
            {getStatusIcon(domain.status)}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

