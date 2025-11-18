'use client'

import Link from 'next/link'
import { Navbar } from '@/components/layout/navbar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Cloud, Globe, Plus, Settings, ArrowRight, Shield, Zap } from 'lucide-react'
import { usePrefetchAccounts } from '@/lib/hooks/use-accounts'
import { usePrefetchDomains } from '@/lib/hooks/use-domains'
import { cn } from '@/lib/utils'

const features = [
  {
    name: 'Cloudflare Accounts',
    description: 'Manage your Cloudflare accounts and API keys',
    href: '/accounts',
    icon: Cloud,
    color: 'bg-blue-500',
    prefetch: 'accounts' as const,
  },
  {
    name: 'Domains',
    description: 'View and manage all your domains',
    href: '/domains',
    icon: Globe,
    color: 'bg-green-500',
    prefetch: 'domains' as const,
  },
  {
    name: 'Add Domain',
    description: 'Add a new domain to Cloudflare',
    href: '/domains/new',
    icon: Plus,
    color: 'bg-purple-500',
    prefetch: 'accounts' as const,
  },
  {
    name: 'Settings',
    description: 'Manage cPanel Server IP templates',
    href: '/settings/templates',
    icon: Settings,
    color: 'bg-orange-500',
  },
]

export default function Home() {
  const prefetchAccounts = usePrefetchAccounts()
  const prefetchDomains = usePrefetchDomains()

  const handlePrefetch = (type: 'accounts' | 'domains' | null) => {
    if (type === 'accounts') prefetchAccounts()
    if (type === 'domains') prefetchDomains()
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl md:text-6xl mb-4">
            Cloudflare Domain
            <span className="text-primary"> Management</span>
          </h1>
          <p className="mt-3 max-w-md mx-auto text-base text-muted-foreground sm:text-lg md:mt-5 md:text-xl md:max-w-3xl">
            Manage your Cloudflare domains, DNS records, and settings all in one place
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <Card className="border-2 hover:border-primary/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Quick Access</CardTitle>
              <Zap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">4</div>
              <p className="text-xs text-muted-foreground">Main sections</p>
            </CardContent>
          </Card>
          <Card className="border-2 hover:border-primary/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Security</CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">Protected</div>
              <p className="text-xs text-muted-foreground">API keys encrypted</p>
            </CardContent>
          </Card>
          <Card className="border-2 hover:border-primary/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Automation</CardTitle>
              <Cloud className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">Auto</div>
              <p className="text-xs text-muted-foreground">DNS setup</p>
            </CardContent>
          </Card>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <Link
                key={feature.name}
                href={feature.href}
                onMouseEnter={() => handlePrefetch(feature.prefetch || null)}
                className="group"
              >
                <Card className="h-full border-2 hover:border-primary hover:shadow-lg transition-all duration-200 cursor-pointer">
                  <CardHeader>
                    <div className={cn(
                      'w-12 h-12 rounded-lg flex items-center justify-center mb-4',
                      feature.color,
                      'group-hover:scale-110 transition-transform'
                    )}>
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-xl group-hover:text-primary transition-colors">
                      {feature.name}
                    </CardTitle>
                    <CardDescription className="mt-2">
                      {feature.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center text-primary font-medium group-hover:translate-x-1 transition-transform">
                      Get started
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </main>
    </div>
  )
}

