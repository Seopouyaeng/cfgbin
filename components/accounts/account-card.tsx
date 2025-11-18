import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Trash2, Edit, CheckCircle2, XCircle, Loader2, Cloud } from 'lucide-react'
import { CloudflareAccount } from '@/lib/hooks/use-accounts'

interface AccountCardProps {
  account: CloudflareAccount
  onDelete: (id: string) => void
  isDeleting?: boolean
}

export function AccountCard({ account, onDelete, isDeleting }: AccountCardProps) {
  return (
    <Card className="hover:shadow-md transition-shadow border-2">
      <CardHeader>
        <div className="flex justify-between items-start">
          <div className="flex items-start gap-3 flex-1">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Cloud className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <CardTitle className="text-lg mb-1 truncate">{account.account_name}</CardTitle>
              <CardDescription className="text-xs truncate">
                {account.cf_email || 'No email provided'}
              </CardDescription>
            </div>
          </div>
          {account.is_active ? (
            <Badge variant="success" className="shrink-0">
              <CheckCircle2 className="h-3 w-3 mr-1" />
              Active
            </Badge>
          ) : (
            <Badge variant="outline" className="shrink-0">
              <XCircle className="h-3 w-3 mr-1" />
              Inactive
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {account.cf_account_id && (
          <div className="mb-4 p-2 bg-muted rounded-md">
            <p className="text-xs font-medium text-muted-foreground mb-1">Account ID</p>
            <p className="text-xs font-mono">{account.cf_account_id}</p>
          </div>
        )}
        <div className="flex gap-2">
          <Link href={`/accounts/${account.id}/edit`} className="flex-1">
            <Button variant="outline" className="w-full" size="sm">
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => onDelete(account.id)}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

