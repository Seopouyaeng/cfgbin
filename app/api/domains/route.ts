import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { CloudflareClient } from '@/lib/cloudflare/client'
import { decryptApiKey, encrypt, decrypt } from '@/lib/encryption'
import { logActivity } from '@/lib/logging'

export const runtime = 'edge'

// Helper function to safely decrypt data (for backward compatibility with unencrypted data)
async function safeDecrypt(encryptedValue: string | null): Promise<string | null> {
  if (!encryptedValue) return null
  
  // Check if value looks like base64 (encrypted data)
  // Base64 strings typically contain A-Z, a-z, 0-9, +, /, and = padding
  const base64Regex = /^[A-Za-z0-9+/]+=*$/
  const looksLikeBase64 = base64Regex.test(encryptedValue) && encryptedValue.length > 16
  
  // If it doesn't look like base64, assume it's plain text (backward compatibility)
  if (!looksLikeBase64) {
    return encryptedValue
  }
  
  try {
    return await decrypt(encryptedValue)
  } catch (error: any) {
    // Log error for debugging
    console.error('Decryption error:', {
      error: error?.message || 'Unknown error',
      valueLength: encryptedValue.length,
      valuePreview: encryptedValue.substring(0, 20) + '...',
    })
    
    // If decryption fails, assume data is not encrypted (backward compatibility)
    // Return original value
    return encryptedValue
  }
}

// Helper function to safely decrypt API key (for backward compatibility with unencrypted data)
async function safeDecryptApiKey(encryptedApiKey: string | null): Promise<string> {
  if (!encryptedApiKey) {
    throw new Error('API key is missing')
  }
  
  // Check if value looks like base64 (encrypted data)
  // Base64 strings typically contain A-Z, a-z, 0-9, +, /, and = padding
  const base64Regex = /^[A-Za-z0-9+/]+=*$/
  const looksLikeBase64 = base64Regex.test(encryptedApiKey) && encryptedApiKey.length > 16
  
  // If it doesn't look like base64, assume it's plain text (backward compatibility)
  if (!looksLikeBase64) {
    console.warn('API key appears to be unencrypted (backward compatibility mode)')
    return encryptedApiKey
  }
  
  try {
    return await decryptApiKey(encryptedApiKey)
  } catch (error: any) {
    // Log detailed error for debugging
    console.error('API key decryption error:', {
      error: error?.message || 'Unknown error',
      errorName: error?.name,
      stack: error?.stack?.substring(0, 200),
      valueLength: encryptedApiKey.length,
      valuePreview: encryptedApiKey.substring(0, 20) + '...',
      hasEncryptionKey: !!process.env.ENCRYPTION_KEY,
    })
    
    // If decryption fails, check if ENCRYPTION_KEY is set
    if (!process.env.ENCRYPTION_KEY) {
      throw new Error('ENCRYPTION_KEY environment variable is not set. Cannot decrypt API key.')
    }
    
    // If decryption fails and ENCRYPTION_KEY is set, the data might be corrupted or encrypted with different key
    throw new Error(`Failed to decrypt API key: ${error?.message || 'Unknown error'}. The API key may be corrupted or encrypted with a different key.`)
  }
}

// Helper function to decrypt nameservers array
async function decryptNameservers(nameservers: string[] | null): Promise<string[]> {
  if (!nameservers || nameservers.length === 0) return []
  
  const base64Regex = /^[A-Za-z0-9+/]+=*$/
  
  try {
    return await Promise.all(nameservers.map(async (ns) => {
      // Check if it looks like base64
      if (!ns || !base64Regex.test(ns) || ns.length <= 16) {
        return ns // Return as-is if doesn't look encrypted
      }
      try {
        return await decrypt(ns)
      } catch (error: any) {
        console.error('Nameserver decryption error:', {
          error: error?.message || 'Unknown error',
          ns: ns.substring(0, 20) + '...',
        })
        return ns // Return original if decrypt fails
      }
    }))
  } catch (error: any) {
    console.error('Nameservers decryption error:', error?.message || 'Unknown error')
    // If decryption fails, assume data is not encrypted (backward compatibility)
    return nameservers
  }
}

// GET /api/domains - List all domains
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()
    // Use NextRequest.nextUrl for Edge Runtime compatibility
    const accountId = request.nextUrl.searchParams.get('account_id')
    const status = request.nextUrl.searchParams.get('status')

    let query = supabase
      .from('domains')
      .select(`
        *,
        cloudflare_accounts (
          id,
          account_name,
          cf_email
        )
      `)
      .order('created_at', { ascending: false })

    if (accountId) {
      query = query.eq('cloudflare_account_id', accountId)
    }

    if (status) {
      query = query.eq('status', status)
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    // Decrypt sensitive data for each domain
    const decryptedDomains = await Promise.all((data || []).map(async (domain: any) => ({
      ...domain,
      domain_name: await safeDecrypt(domain.domain_name),
      note: await safeDecrypt(domain.note),
      nameservers: await decryptNameservers(domain.nameservers),
    })))

    // Set cache headers for client-side caching
    // Data is decrypted on server, cached on client via React Query
    const response = NextResponse.json({ domains: decryptedDomains })
    response.headers.set('Cache-Control', 'private, no-cache, no-store, must-revalidate')
    response.headers.set('X-Content-Type-Options', 'nosniff')
    
    return response
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/domains - Create domain + auto DNS setup
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    // Parse body with better error handling for Edge Runtime
    let body
    try {
      body = await request.json()
    } catch (parseError: any) {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      )
    }
    const { domain_name, cloudflare_account_id, cpanel_ip, note } = body

    // Log received data for debugging
    console.log('Received domain creation request:', {
      domain_name,
      cloudflare_account_id,
      cpanel_ip: cpanel_ip ? `${cpanel_ip.substring(0, 10)}...` : 'null/undefined',
      hasCpanelIp: !!cpanel_ip,
      cpanelIpType: typeof cpanel_ip,
    })

    // Validation
    if (!domain_name || !cloudflare_account_id) {
      return NextResponse.json(
        { error: 'Missing required fields: domain_name, cloudflare_account_id' },
        { status: 400 }
      )
    }

    // Validate domain format
    const domainRegex = /^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i
    if (!domainRegex.test(domain_name)) {
      return NextResponse.json(
        { error: 'Invalid domain format' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    // Get Cloudflare account
    const { data: account, error: accountError } = await supabase
      .from('cloudflare_accounts')
      .select('*')
      .eq('id', cloudflare_account_id)
      .single()

    if (accountError || !account) {
      return NextResponse.json(
        { error: 'Cloudflare account not found' },
        { status: 404 }
      )
    }

    // Check if domain already exists
    // Since domain_name is encrypted, we need to decrypt all domains to compare
    const { data: allDomains } = await supabase
      .from('domains')
      .select('id, domain_name')

    if (allDomains && allDomains.length > 0) {
      // Decrypt all domain names and check for duplicates
      const decryptedDomainNames = await Promise.all(
        allDomains.map(async (d: any) => ({
          id: d.id,
          domain_name: await safeDecrypt(d.domain_name),
        }))
      )
      
      const existingDomain = decryptedDomainNames.find(
        (d: any) => d.domain_name === domain_name
      )

      if (existingDomain) {
        return NextResponse.json(
          { error: 'Domain already exists' },
          { status: 409 }
        )
      }
    }

    // Decrypt API key and create Cloudflare client
    let apiKey
    try {
      apiKey = await safeDecryptApiKey(account.cf_api_key)
    } catch (decryptError: any) {
      console.error('API key decryption error:', decryptError?.message)
      return NextResponse.json(
        { 
          error: 'Failed to decrypt API key',
          details: process.env.NODE_ENV === 'development' ? decryptError?.message : undefined
        },
        { status: 500 }
      )
    }
    
    const email = account.cf_email || null
    let cfClient
    try {
      cfClient = new CloudflareClient(email, apiKey)
    } catch (clientError: any) {
      console.error('CloudflareClient creation error:', clientError?.message)
      return NextResponse.json(
        { error: 'Failed to create Cloudflare client' },
        { status: 500 }
      )
    }

    // Create zone in Cloudflare
    let zone
    try {
      zone = await cfClient.createZone(domain_name, account.cf_account_id || undefined)
    } catch (error: any) {
      console.error('createZone error:', error?.message, error?.name)
      return NextResponse.json(
        { error: error?.message || 'Failed to create zone in Cloudflare' },
        { status: 500 }
      )
    }

    // Encrypt sensitive data before saving
    const encryptedDomainName = await encrypt(domain_name)
    const encryptedNote = note ? await encrypt(note) : null
    // Encrypt each nameserver individually
    const nameserversArray = zone.name_servers || []
    const encryptedNameservers = nameserversArray.length > 0
      ? await Promise.all(nameserversArray.map(ns => encrypt(ns)))
      : []

    // Save domain to database
    const { data: domain, error: domainError } = await supabase
      .from('domains')
      .insert({
        cloudflare_account_id,
        domain_name: encryptedDomainName,
        cf_zone_id: zone.id,
        status: zone.status === 'active' ? 'active' : 'pending',
        nameservers: encryptedNameservers,
        cpanel_ip: cpanel_ip || null,
        note: encryptedNote,
      })
      .select()
      .single()

    if (domainError) {
      // If database insert fails, try to delete zone from Cloudflare
      try {
        await cfClient.deleteZone(zone.id)
      } catch (e) {
        // Ignore cleanup errors
      }

      return NextResponse.json(
        { error: domainError.message },
        { status: 500 }
      )
    }

    // Auto setup DNS records if cPanel IP provided
    console.log('Checking cPanel IP for DNS setup:', {
      cpanel_ip,
      hasCpanelIp: !!cpanel_ip,
      trimmed: cpanel_ip ? cpanel_ip.trim() : null,
      willSetup: !!(cpanel_ip && cpanel_ip.trim()),
    })
    
    if (cpanel_ip && cpanel_ip.trim()) {
      try {
        const trimmedIp = cpanel_ip.trim()
        console.log(`Setting up DNS records for domain ${domain_name} with IP ${trimmedIp}, zone status: ${zone.status}`)
        
        // Wait for zone to be active (retry up to 5 times with 2 second intervals)
        let zoneActive = zone.status === 'active'
        let retryCount = 0
        const maxRetries = 5
        
        while (!zoneActive && retryCount < maxRetries) {
          console.log(`Zone ${zone.id} is ${zone.status}, waiting 2 seconds before retry ${retryCount + 1}/${maxRetries}...`)
          await new Promise(resolve => setTimeout(resolve, 2000))
          
          // Check zone status again
          try {
            const updatedZone = await cfClient.getZone(zone.id)
            zoneActive = updatedZone.status === 'active'
            console.log(`Zone status check: ${updatedZone.status} (active: ${zoneActive})`)
          } catch (zoneError: any) {
            console.error('Error checking zone status:', zoneError?.message)
            // Continue anyway, might work
            zoneActive = true
          }
          retryCount++
        }
        
        if (!zoneActive) {
          console.warn(`Zone ${zone.id} still not active after ${maxRetries} retries, proceeding anyway...`)
        }

        // A record for root domain (use '@' for root domain in Cloudflare API)
        // TTL: 1 = Auto (Cloudflare uses 1 for auto TTL)
        // Proxied: true = Orange cloud (ON)
        const trimmedIp = cpanel_ip.trim()
        console.log(`Creating A record for zone ${zone.id} with IP ${trimmedIp}`)
        const aRecord = await cfClient.createDNSRecord(zone.id, {
          type: 'A',
          name: '@', // '@' represents root domain in Cloudflare API
          content: trimmedIp,
          ttl: 1, // Auto TTL
          proxied: true, // Proxy ON (Orange cloud)
        })
        console.log('Created A record:', JSON.stringify(aRecord, null, 2))

        // Save A record to database
        if (aRecord.id) {
          const { error: aRecordError } = await supabase.from('dns_records').insert({
            domain_id: domain.id,
            cf_record_id: aRecord.id,
            record_type: 'A',
            name: '@',
            content: cpanel_ip.trim(),
            ttl: 1, // Auto TTL
            proxied: true, // Proxy ON
          })
          if (aRecordError) {
            console.error('Error saving A record to database:', aRecordError)
          } else {
            console.log('A record saved to database')
          }
        } else {
          console.warn('A record created but no ID returned')
        }

        // CNAME for www (use 'www' as name, '@' as content for root domain)
        // TTL: 1 = Auto (Cloudflare uses 1 for auto TTL)
        // Proxied: true = Orange cloud (ON)
        console.log(`Creating CNAME record for zone ${zone.id}`)
        const cnameRecord = await cfClient.createDNSRecord(zone.id, {
          type: 'CNAME',
          name: 'www',
          content: '@', // '@' points to root domain
          ttl: 1, // Auto TTL
          proxied: true, // Proxy ON (Orange cloud)
        })
        console.log('Created CNAME record:', JSON.stringify(cnameRecord, null, 2))

        // Save CNAME record to database
        if (cnameRecord.id) {
          const { error: cnameRecordError } = await supabase.from('dns_records').insert({
            domain_id: domain.id,
            cf_record_id: cnameRecord.id,
            record_type: 'CNAME',
            name: 'www',
            content: '@',
            ttl: 1, // Auto TTL
            proxied: true, // Proxy ON
          })
          if (cnameRecordError) {
            console.error('Error saving CNAME record to database:', cnameRecordError)
          } else {
            console.log('CNAME record saved to database')
          }
        } else {
          console.warn('CNAME record created but no ID returned')
        }

        console.log(`Successfully created DNS records for domain ${domain_name} with IP ${cpanel_ip}`)
      } catch (dnsError: any) {
        // Log detailed error for debugging
        const errorDetails = {
          error: dnsError.message,
          errorName: dnsError.name,
          code: dnsError.code,
          stack: dnsError.stack?.substring(0, 500),
          response: dnsError.response?.data,
          zoneId: zone.id,
          zoneStatus: zone.status,
          cpanelIp: cpanel_ip,
          domainName: domain_name
        }
        console.error('DNS setup error:', JSON.stringify(errorDetails, null, 2))
        
        // If it's a CloudflareAPIError, log the errors array
        if (dnsError.errors && Array.isArray(dnsError.errors)) {
          console.error('Cloudflare API errors:', JSON.stringify(dnsError.errors, null, 2))
        }
        
        // Decrypt sensitive data before returning response
        const decryptedDomain = {
          ...domain,
          domain_name: await safeDecrypt(domain.domain_name),
          note: await safeDecrypt(domain.note),
          nameservers: await decryptNameservers(domain.nameservers),
        }

        // Return error in response so user knows DNS setup failed
        // But don't fail domain creation - domain is still created
        return NextResponse.json({ 
          domain: decryptedDomain,
          warning: `Domain created successfully, but DNS records setup failed: ${dnsError.message}. Please add DNS records manually in Cloudflare Dashboard.`
        }, { status: 201 })
      }
    } else {
      console.log(`No cPanel IP provided for domain ${domain_name}, skipping DNS setup`)
    }

    // Decrypt sensitive data before returning response
    const decryptedDomain = {
      ...domain,
      domain_name: await safeDecrypt(domain.domain_name),
      note: await safeDecrypt(domain.note),
      nameservers: await decryptNameservers(domain.nameservers),
    }

    // Log activity
    await logActivity({
      user_id: user.id,
      action_type: 'domain_added',
      entity_type: 'domain',
      entity_id: domain.id,
      entity_name: domain_name,
      details: {
        cloudflare_account_id: cloudflare_account_id,
        cpanel_ip: cpanel_ip || null,
        cf_zone_id: zone.id,
        status: zone.status,
      },
    })

    return NextResponse.json({ domain: decryptedDomain }, { status: 201 })
  } catch (error: any) {
    // Better error logging for Edge Runtime
    console.error('POST /api/domains error:', {
      message: error?.message,
      name: error?.name,
      stack: error?.stack?.substring(0, 200),
    })
    
    return NextResponse.json(
      { 
        error: error?.message || 'Internal server error',
        details: process.env.NODE_ENV === 'development' ? error?.stack : undefined
      },
      { status: 500 }
    )
  }
}

