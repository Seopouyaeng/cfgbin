import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { CloudflareClient } from '@/lib/cloudflare/client'
import { decryptApiKey } from '@/lib/encryption'

export const runtime = 'edge'

// POST /api/accounts/[id]/verify - Verify account credentials
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()

    const { data: account, error } = await supabase
      .from('cloudflare_accounts')
      .select('cf_email, cf_api_key')
      .eq('id', params.id)
      .single()

    if (error || !account) {
      return NextResponse.json(
        { error: 'Account not found' },
        { status: 404 }
      )
    }

    // Decrypt and verify API key
    const apiKey = await decryptApiKey(account.cf_api_key)
    const email = account.cf_email || null
    const cfClient = new CloudflareClient(email, apiKey)
    const isValid = await cfClient.verifyCredentials()

    return NextResponse.json({ valid: isValid })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error', valid: false },
      { status: 500 }
    )
  }
}

