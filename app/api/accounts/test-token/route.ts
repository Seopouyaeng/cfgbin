import { NextRequest, NextResponse } from 'next/server'
import { CloudflareClient, CloudflareAPIError } from '@/lib/cloudflare/client'

export const runtime = 'edge'

// POST /api/accounts/test-token - Test API token (for debugging)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, api_key } = body

    if (!api_key) {
      return NextResponse.json(
        { error: 'API key is required' },
        { status: 400 }
      )
    }

    const trimmedEmail = email && email.trim() !== '' ? email.trim() : null
    const cleanApiKey = api_key.trim().replace(/\s+/g, '')

    // Create client
    const cfClient = new CloudflareClient(trimmedEmail, cleanApiKey)

    // Test different endpoints
    const results: any = {
      isToken: cfClient['isToken'],
      testResults: {},
    }

    // Test 1: Verify token
    try {
      const isValid = await cfClient.verifyCredentials()
      results.testResults.verify = { success: isValid }
    } catch (error: any) {
      results.testResults.verify = {
        success: false,
        error: error.message,
        code: error.code,
      }
    }

    // Test 2: List zones
    try {
      const zones = await cfClient.listZones()
      results.testResults.listZones = {
        success: true,
        count: zones.length,
      }
    } catch (error: any) {
      results.testResults.listZones = {
        success: false,
        error: error.message,
        code: error.code,
      }
    }

    return NextResponse.json(results)
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

