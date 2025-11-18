import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { CloudflareClient } from '@/lib/cloudflare/client'
import { decryptApiKey, decrypt } from '@/lib/encryption'
import { logActivity } from '@/lib/logging'
import { verifyUserPin, hasUserPin } from '@/lib/auth/auth'

export const runtime = 'edge'

// Helper function to safely decrypt data
async function safeDecrypt(encryptedValue: string | null): Promise<string | null> {
  if (!encryptedValue) return null
  
  // Check if value looks like base64 (encrypted data)
  const base64Regex = /^[A-Za-z0-9+/]+=*$/
  const looksLikeBase64 = base64Regex.test(encryptedValue) && encryptedValue.length > 16
  
  // If it doesn't look like base64, assume it's plain text (backward compatibility)
  if (!looksLikeBase64) {
    return encryptedValue
  }
  
  try {
    return await decrypt(encryptedValue)
  } catch (error: any) {
    console.error('Decryption error:', {
      error: error?.message || 'Unknown error',
      valueLength: encryptedValue.length,
      valuePreview: encryptedValue.substring(0, 20) + '...',
    })
    return encryptedValue
  }
}

// POST /api/domains/bulk-edit-dns - Bulk edit DNS records for multiple domains
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const body = await request.json()
    const { domainIds, recordType, recordName, updates, pin } = body

    // Validate required fields
    if (!domainIds || !Array.isArray(domainIds) || domainIds.length === 0) {
      return NextResponse.json(
        { error: 'Domain IDs are required' },
        { status: 400 }
      )
    }

    if (!recordType || !recordName) {
      return NextResponse.json(
        { error: 'Record type and name are required' },
        { status: 400 }
      )
    }

    if (!updates || Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: 'At least one update field is required' },
        { status: 400 }
      )
    }

    // Validate PIN
    if (!pin) {
      return NextResponse.json(
        { error: 'PIN is required to edit DNS records' },
        { status: 400 }
      )
    }

    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
      return NextResponse.json(
        { error: 'PIN must be 6 digits' },
        { status: 400 }
      )
    }

    // Check if user has PIN set
    const hasUserPinSet = await hasUserPin(user.id)
    if (!hasUserPinSet) {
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

    // Get all domains with their account info
    const { data: domains, error: domainsError } = await supabase
      .from('domains')
      .select(`
        *,
        cloudflare_accounts (*)
      `)
      .in('id', domainIds)

    if (domainsError || !domains || domains.length === 0) {
      return NextResponse.json(
        { error: 'Domains not found' },
        { status: 404 }
      )
    }

    const results: Array<{
      domainId: string
      domainName: string
      success: boolean
      error?: string
    }> = []

    // Process each domain
    for (const domain of domains) {
      try {
        const account = domain.cloudflare_accounts
        const apiKey = await decryptApiKey(account.cf_api_key)
        const email = account.cf_email ? await safeDecrypt(account.cf_email) : null
        const cfClient = new CloudflareClient(email, apiKey)

        // Get DNS records for this domain
        const dnsRecords = await cfClient.listDNSRecords(domain.cf_zone_id)

        // Find the record to update
        const recordToUpdate = dnsRecords.find(
          (record) => record.type === recordType && record.name === recordName
        )

        if (!recordToUpdate || !recordToUpdate.id) {
          const domainName = await safeDecrypt(domain.domain_name) || 'Unknown'
          results.push({
            domainId: domain.id,
            domainName,
            success: false,
            error: `DNS record ${recordType} ${recordName} not found`,
          })
          continue
        }

        // Prepare update data
        const updateData: any = {}
        if (updates.content !== undefined) updateData.content = updates.content
        if (updates.ttl !== undefined) updateData.ttl = updates.ttl
        if (updates.proxied !== undefined) updateData.proxied = updates.proxied
        if (updates.priority !== undefined) updateData.priority = updates.priority

        // Update DNS record
        await cfClient.updateDNSRecord(
          domain.cf_zone_id,
          recordToUpdate.id,
          updateData
        )

        const domainName = await safeDecrypt(domain.domain_name) || 'Unknown'
        results.push({
          domainId: domain.id,
          domainName,
          success: true,
        })

        // Log activity
        await logActivity({
          user_id: user.id,
          action_type: 'dns_record_updated',
          entity_type: 'domain',
          entity_id: domain.id,
          entity_name: domainName,
          details: {
            record_type: recordType,
            record_name: recordName,
            updates: updateData,
          },
        })
      } catch (error: any) {
        const domainName = await safeDecrypt(domain.domain_name) || 'Unknown'
        results.push({
          domainId: domain.id,
          domainName,
          success: false,
          error: error.message || 'Failed to update DNS record',
        })
      }
    }

    const successCount = results.filter((r) => r.success).length
    const failCount = results.filter((r) => !r.success).length

    return NextResponse.json({
      success: true,
      results,
      summary: {
        total: results.length,
        success: successCount,
        failed: failCount,
      },
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

