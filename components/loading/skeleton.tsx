import { cn } from '@/lib/utils'

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-muted', className)}
      {...props}
    />
  )
}

export function CardSkeleton() {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="space-y-4">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  )
}

export function AccountCardSkeleton() {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="space-y-4">
        <div className="flex justify-between items-start">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-48" />
          </div>
          <Skeleton className="h-5 w-5 rounded-full" />
        </div>
        <Skeleton className="h-4 w-24" />
        <div className="flex gap-2">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="h-9 w-9" />
        </div>
      </div>
    </div>
  )
}

export function DomainCardSkeleton() {
  return (
    <div className="rounded-lg border bg-card hover:shadow-md transition-shadow">
      {/* CardHeader - matching domain card structure */}
      <div className="pb-2 px-4 pt-4">
        <div className="flex items-start gap-2">
          {/* Icon/Logo skeleton - matching p-1.5 bg-green-100 rounded */}
          <Skeleton className="h-7 w-7 rounded shrink-0" />
          <div className="flex-1 min-w-0">
            {/* Domain name with copy button */}
            <div className="flex items-center gap-1.5 mb-0.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-3.5 rounded shrink-0" />
            </div>
            {/* Account name description */}
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      </div>
      {/* CardContent - matching domain card structure */}
      <div className="pt-0 px-4 pb-4 space-y-2">
        {/* Nameserver section - matching p-1.5 bg-muted rounded */}
        <div className="p-1.5 bg-muted rounded">
          <div className="flex items-center gap-1 mb-0.5">
            <Skeleton className="h-3 w-3" />
            <Skeleton className="h-3 w-8" />
          </div>
          <Skeleton className="h-3 w-40" />
        </div>
        {/* IP and Note section - matching flex gap-1.5 text-xs */}
        <div className="flex gap-1.5 text-xs">
          <Skeleton className="h-5 w-20 rounded" />
          <Skeleton className="h-5 w-24 rounded flex-1" />
        </div>
        {/* Action buttons and status icon - matching flex items-center justify-between pt-1 */}
        <div className="flex items-center justify-between pt-1">
          {/* Action buttons - matching h-7 w-7 */}
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-7 w-7 rounded" />
            <Skeleton className="h-7 w-7 rounded" />
          </div>
          {/* Status icon - matching h-5 w-5 */}
          <Skeleton className="h-5 w-5 rounded-full" />
        </div>
      </div>
    </div>
  )
}

