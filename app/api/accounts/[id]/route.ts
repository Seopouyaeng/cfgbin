import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { encryptApiKey } from '@/lib/encryption'
import { CloudflareClient } from '@/lib/cloudflare/client'
import { verifyUserPin, hasUserPin } from '@/lib/auth/auth'
import { logActivity } from '@/lib/logging'

export const runtime = 'edge'

// GET /api/accounts/[id] - Get account by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    // Handle params - Next.js 15 uses Promise, Next.js 14 uses object
    const resolvedParams = params instanceof Promise ? await params : params
    const accountId = resolvedParams.id

    const supabase = createServerClient()
    
    const { data, error } = await supabase
      .from('cloudflare_accounts')
      .select('*')
      .eq('id', accountId)
      .single()

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Account not found' },
        { status: 404 }
      )
    }

    // Don't return encrypted API key
    const { cf_api_key, ...safeData } = data

    return NextResponse.json({ account: safeData })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/accounts/[id] - Update account
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    // Handle params - Next.js 15 uses Promise, Next.js 14 uses object
    const resolvedParams = params instanceof Promise ? await params : params
    const accountId = resolvedParams.id

    const body = await request.json()
    const { account_name, cf_email, cf_api_key, cf_account_id, is_active } = body

    const supabase = createServerClient()

    // Build update object
    const updateData: any = {}
    if (account_name !== undefined) updateData.account_name = account_name
    if (cf_email !== undefined) updateData.cf_email = cf_email
    if (cf_account_id !== undefined) updateData.cf_account_id = cf_account_id
    if (is_active !== undefined) updateData.is_active = is_active

    // If API key is provided, verify and encrypt it
    if (cf_api_key) {
      // Email is optional for API Token
      const email = cf_email || null
      
      // Verify API key
      const cfClient = new CloudflareClient(email, cf_api_key)
      const isValid = await cfClient.verifyCredentials()

      if (!isValid) {
        return NextResponse.json(
          { error: 'Invalid Cloudflare API credentials. Please check your API token and try again.' },
          { status: 401 }
        )
      }

      updateData.cf_api_key = await encryptApiKey(cf_api_key)
    }

    const { data, error } = await supabase
      .from('cloudflare_accounts')
      .update(updateData)
      .eq('id', accountId)
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Account name already exists' },
          { status: 409 }
        )
      }
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Account not found' },
        { status: 404 }
      )
    }

    // Don't return encrypted API key
    const { cf_api_key: _, ...safeData } = data

    // Log activity
    await logActivity({
      user_id: user.id,
      action_type: 'account_updated',
      entity_type: 'account',
      entity_id: data.id,
      entity_name: data.account_name,
      details: {
        updated_fields: Object.keys(updateData),
        cf_email: data.cf_email,
        cf_account_id: data.cf_account_id,
        is_active: data.is_active,
      },
    })

    return NextResponse.json({ account: safeData })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/accounts/[id] - Delete account
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    // Handle params - Next.js 15 uses Promise, Next.js 14 uses object
    const resolvedParams = params instanceof Promise ? await params : params
    const accountId = resolvedParams.id

    // Get PIN from request body
    let body: { pin?: string } = {}
    try {
      body = await request.json()
    } catch {
      // Body might be empty or invalid JSON
    }
    
    const { pin } = body

    if (!pin) {
      return NextResponse.json(
        { error: 'PIN is required to delete account' },
        { status: 400 }
      )
    }

    // Validate PIN format
    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
      return NextResponse.json(
        { error: 'PIN must be 6 digits' },
        { status: 400 }
      )
    }

    // Check if user has PIN set
    const hasPin = await hasUserPin(user.id)
    if (!hasPin) {
      return NextResponse.json(
        { error: 'PIN not set. Please set your PIN first.' },
        { status: 400 }
      )
    }

    // Verify PIN
    try {
      const isValid = await verifyUserPin(user.id, pin)
      if (!isValid) {
        return NextResponse.json(
          { error: 'Invalid PIN' },
          { status: 401 }
        )
      }
    } catch (pinError: any) {
      return NextResponse.json(
        { error: pinError.message || 'PIN verification failed' },
        { status: 401 }
      )
    }

    const supabase = createServerClient()

    // Verify account exists
    // Note: This only deletes the account data from database, NOT from Cloudflare
    const { data: account, error: accountError } = await supabase
      .from('cloudflare_accounts')
      .select('id, account_name')
      .eq('id', accountId)
      .single()

    if (accountError) {
      console.error('Account query error:', {
        accountId,
        error: accountError.message,
        code: accountError.code,
        details: accountError.details,
      })
      return NextResponse.json(
        { error: accountError.message || 'Account not found' },
        { status: 404 }
      )
    }

    if (!account) {
      console.error('Account not found:', { accountId })
      return NextResponse.json(
        { error: 'Account not found' },
        { status: 404 }
      )
    }

    // Get account name before deletion for logging
    const accountName = account.account_name || 'Unknown Account'

    // Delete account from database only
    // IMPORTANT: This does NOT delete the account from Cloudflare
    // It only removes the account data from our database
    const { error } = await supabase
      .from('cloudflare_accounts')
      .delete()
      .eq('id', accountId)

    if (error) {
      console.error('Delete account error:', {
        accountId,
        error: error.message,
        code: error.code,
      })
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    // Log activity
    await logActivity({
      user_id: user.id,
      action_type: 'account_deleted',
      entity_type: 'account',
      entity_id: accountId,
      entity_name: accountName,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

