import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { encryptApiKey } from '@/lib/encryption'
import { CloudflareClient, CloudflareAPIError } from '@/lib/cloudflare/client'
import { logActivity } from '@/lib/logging'

export const runtime = 'edge'

// GET /api/accounts - List all accounts
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()
    
    const { data, error } = await supabase
      .from('cloudflare_accounts')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    // Don't return encrypted API keys
    const safeData = data?.map(({ cf_api_key, ...rest }) => rest) || []

    // Set cache headers - data is cached on client via React Query
    const response = NextResponse.json({ accounts: safeData })
    response.headers.set('Cache-Control', 'private, no-cache, no-store, must-revalidate')
    
    return response
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/accounts - Create new account
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const body = await request.json()
    const { account_name, cf_email, cf_api_key, cf_account_id } = body

    // Validation
    if (!account_name || !cf_api_key) {
      return NextResponse.json(
        { error: 'Missing required fields: account_name, cf_api_key' },
        { status: 400 }
      )
    }

    // Email is optional but recommended for identification
    // Trim email to handle empty strings
    const email = cf_email && cf_email.trim() !== '' ? cf_email.trim() : null
    const apiKey = cf_api_key.trim()

    // Auto-detect: If API key is >= 40 chars, it's likely an API Token
    // For API Token, email is optional but can be provided for reference
    // Also check if email is empty - if empty, definitely a token
    // Note: API Tokens can be exactly 40 characters, so we use >= not >
    const isLikelyToken = apiKey.length >= 40 || !email
    
    // Verify API key with Cloudflare
    // For API Token, email is not used for auth but can be provided for reference
    // For Global API Key, email is required for auth
    let cfClient: CloudflareClient | null = null
    let isValid = false
    let errorMessage = 'Invalid Cloudflare API credentials'
    
    try {
      // Create CloudflareClient - this might throw if email is required but missing
      try {
        cfClient = new CloudflareClient(email, apiKey)
      } catch (clientError: any) {
        // Handle constructor errors (e.g., missing email for Global API Key)
        errorMessage = clientError.message || 'Failed to initialize Cloudflare client'
        console.error('CloudflareClient initialization error:', clientError)
        return NextResponse.json(
          { error: errorMessage },
          { status: 400 }
        )
      }
      
      // Verify credentials - this will throw CloudflareAPIError if there's a clear error
      try {
        isValid = await cfClient.verifyCredentials()
      } catch (verifyErr: any) {
        // If verification throws an error, it's a CloudflareAPIError with details
        if (verifyErr instanceof CloudflareAPIError) {
          // Re-throw to be handled in outer catch block
          throw verifyErr
        }
        // Otherwise, token might still be valid but verification method failed
        isValid = false
      }
    } catch (error: any) {
      console.error('Verification error:', error)
      
      // Handle CloudflareAPIError
      if (error instanceof CloudflareAPIError) {
        errorMessage = error.message
        
        // Handle specific error codes with user-friendly messages
        if (error.code === 6003) {
          errorMessage = 'Invalid API token. The token may be expired, revoked, or incorrect. Please check your token in Cloudflare Dashboard.'
        } else if (error.code === 9103) {
          errorMessage = 'Invalid request headers. This usually means the API token format is incorrect. Please check that you copied the token correctly (no extra spaces).'
        } else if (error.code === 1004) {
          errorMessage = 'Authentication error. Please check your email and API key are correct.'
        } else if (error.code === 1003 || error.code === 9109) {
          // Permission errors - token is valid but lacks permissions
          errorMessage = error.message || 'Token is valid but lacks required permissions. Please check token permissions in Cloudflare Dashboard.'
        } else if (error.message?.includes('Invalid') || error.message?.includes('invalid')) {
          errorMessage = error.message
        }
      } else if (error.response?.data?.errors?.[0]) {
        const cfErr = error.response.data.errors[0]
        errorMessage = `Cloudflare API Error (${cfErr.code}): ${cfErr.message}`
        
        // Handle specific error codes
        if (cfErr.code === 6003) {
          errorMessage = 'Invalid API token. Please check your token and try again.'
        } else if (cfErr.code === 9103) {
          errorMessage = 'Invalid request headers. Please check your API token format (no spaces, correct Bearer format).'
        } else if (cfErr.code === 1004) {
          errorMessage = 'Authentication error. Please verify your credentials.'
        } else if (cfErr.code === 1003 || cfErr.code === 9109) {
          errorMessage = `Token is valid but lacks required permissions: ${cfErr.message}`
        }
      } else if (error.message) {
        errorMessage = error.message
      } else {
        // Unknown error
        errorMessage = 'An unexpected error occurred during verification. Please try again.'
        console.error('Unknown verification error:', error)
      }
      
      // Set isValid to false if error occurred
      isValid = false
    }

    if (!isValid || !cfClient) {
      // Log detailed error for debugging
      console.error('Account creation failed:', {
        isToken: cfClient?.isToken ?? 'unknown',
        hasEmail: !!email,
        apiKeyLength: apiKey.length,
        errorMessage,
        hasClient: !!cfClient
      })
      
      return NextResponse.json(
        { error: errorMessage },
        { status: 401 }
      )
    }

    // Encrypt API key
    const encryptedApiKey = await encryptApiKey(cf_api_key)

    // Save to database
    // Email is saved even for API Token (for reference/identification)
    const supabase = createServerClient()
    const { data, error } = await supabase
      .from('cloudflare_accounts')
      .insert({
        account_name,
        cf_email: email || null, // Save email if provided, null if empty
        cf_api_key: encryptedApiKey,
        cf_account_id: cf_account_id || null,
      })
      .select()
      .single()

    if (error) {
      // Handle unique constraint violation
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

    // Don't return encrypted API key
    const { cf_api_key: _, ...safeData } = data

    // Log activity
    await logActivity({
      user_id: user.id,
      action_type: 'account_added',
      entity_type: 'account',
      entity_id: data.id,
      entity_name: account_name,
      details: {
        cf_email: email,
        cf_account_id: cf_account_id || null,
      },
    })

    return NextResponse.json({ account: safeData }, { status: 201 })
  } catch (error: any) {
    // Log full error for debugging
    console.error('Unexpected error in POST /api/accounts:', error)
    
    // Return user-friendly error message
    const errorMessage = error.message || 'Internal server error'
    const statusCode = error.status || 500
    
    return NextResponse.json(
      { 
        error: errorMessage,
        // Include error details in development
        ...(process.env.NODE_ENV === 'development' && { 
          details: error.stack,
          errorType: error.constructor?.name 
        })
      },
      { status: statusCode }
    )
  }
}

