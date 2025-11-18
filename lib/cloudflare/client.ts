import { decryptApiKey } from '../encryption'

export interface CloudflareZone {
  id: string
  name: string
  status: string
  name_servers: string[]
  created_on: string
  modified_on: string
}

export interface CloudflareDNSRecord {
  id?: string
  type: string
  name: string
  content: string
  ttl?: number
  priority?: number
  proxied?: boolean
}

export interface CloudflareAPIResponse<T> {
  success: boolean
  result: T
  errors: Array<{ code: number; message: string }>
  messages: string[]
}

export class CloudflareAPIError extends Error {
  constructor(
    public code: number,
    public message: string,
    public errors?: Array<{ code: number; message: string }>
  ) {
    super(message)
    this.name = 'CloudflareAPIError'
  }
}

export class CloudflareClient {
  private baseURL = 'https://api.cloudflare.com/client/v4'
  private email: string | null
  private apiKey: string
  private headers: Record<string, string>
  public isToken: boolean

  constructor(email: string | null, apiKey: string) {
    this.email = email
    this.apiKey = apiKey
    
    const trimmedEmail = email ? email.trim() : ''
    const cleanApiKey = apiKey.trim()
    
    // API Token detection
    this.isToken = cleanApiKey.length >= 40 || !trimmedEmail
    
    // Log for debugging (only in development)
    if (process.env.NODE_ENV === 'development') {
      console.log('CloudflareClient:', {
        hasEmail: !!trimmedEmail,
        apiKeyLength: cleanApiKey.length,
        isToken: this.isToken,
        authMethod: this.isToken ? 'Bearer Token' : 'Global API Key'
      })
    }

    this.headers = {
      'Content-Type': 'application/json',
    }

    // Use API Token authentication (Bearer token)
    if (this.isToken) {
      const cleanApiKey = apiKey.trim().replace(/\s+/g, '')
      this.headers['Authorization'] = `Bearer ${cleanApiKey}`
      
      if (process.env.NODE_ENV === 'development') {
        console.log('API Token Headers:', {
          'Authorization': `Bearer ${cleanApiKey.substring(0, 20)}...`,
          'Content-Type': this.headers['Content-Type']
        })
      }
    } else {
      if (!trimmedEmail) {
        throw new Error('Email is required for Global API Key authentication')
      }
      this.headers['X-Auth-Email'] = trimmedEmail
      this.headers['X-Auth-Key'] = apiKey.trim()
    }
  }

  /**
   * Create CloudflareClient from encrypted API key
   */
  static async fromEncryptedKey(
    email: string | null,
    encryptedApiKey: string
  ): Promise<CloudflareClient> {
    const apiKey = await decryptApiKey(encryptedApiKey)
    return new CloudflareClient(email, apiKey)
  }

  /**
   * Internal fetch wrapper with error handling
   * Edge Runtime compatible - ensures fetch and headers are used correctly
   */
  private async request<T>(
    method: string,
    path: string,
    body?: any
  ): Promise<CloudflareAPIResponse<T>> {
    const url = `${this.baseURL}${path}`
    
    // Convert headers object to Headers instance for Edge Runtime compatibility
    // This prevents "Illegal invocation" errors in Edge Runtime
    const headers = new Headers()
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, value)
    }
    
    const options: RequestInit = {
      method,
      headers,
    }

    if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      options.body = JSON.stringify(body)
    }

    try {
      // Use fetch directly (Edge Runtime compatible)
      // Don't destructure or bind - use it directly to avoid "Illegal invocation" errors
      const response = await fetch(url, options)
      
      // Call json() method directly on response object to maintain context
      const data: CloudflareAPIResponse<T> = await response.json()

      if (!response.ok || !data.success) {
        const errorMessage = data.errors?.[0]?.message || `HTTP ${response.status}`
        const errorCode = data.errors?.[0]?.code || response.status
        
        console.error('Cloudflare API Error:', {
          code: errorCode,
          message: errorMessage,
          status: response.status,
          errors: data.errors,
        })
        
        throw new CloudflareAPIError(errorCode, errorMessage, data.errors)
      }

      return data
    } catch (error: any) {
      if (error instanceof CloudflareAPIError) {
        throw error
      }
      
      // Network or other errors
      console.error('Cloudflare API Request Error:', error.message)
      throw new CloudflareAPIError(
        0,
        error.message || 'Network error or invalid response'
      )
    }
  }

  /**
   * Verify API credentials
   */
  async verifyCredentials(): Promise<boolean> {
    try {
      if (this.isToken) {
        try {
          const data = await this.request<any>('GET', '/user/tokens/verify')
          if (data && data.success === true) {
            return true
          }
        } catch (verifyError: any) {
          if (verifyError instanceof CloudflareAPIError) {
            if (verifyError.code === 6003 || verifyError.code === 9103) {
              throw verifyError
            }
          }
        }
      } else {
        try {
          const data = await this.request<any>('GET', '/user')
          if (data && data.success === true) {
            return true
          }
        } catch (userError: any) {
          if (userError instanceof CloudflareAPIError) {
            if (userError.code === 6003 || userError.code === 1004) {
              throw userError
            }
          }
        }
      }
      
      // Fallback: Try to list zones
      try {
        const data = await this.request<CloudflareZone[]>('GET', '/zones?per_page=1')
        
        if (data.success === true) {
          return true
        }
        
        if (!data.errors || data.errors.length === 0) {
          return true
        }
        
        const error = data.errors[0]
        if (error.code === 1003 || error.code === 9109) {
          throw new CloudflareAPIError(
            error.code,
            `Token is valid but lacks required permissions: ${error.message}`,
            data.errors
          )
        }
        if (error.code === 6003 || error.code === 9103) {
          throw new CloudflareAPIError(error.code, error.message || 'Invalid API token', data.errors)
        }
      } catch (zonesError: any) {
        if (zonesError instanceof CloudflareAPIError) {
          throw zonesError
        }
        console.error('Zones endpoint error:', zonesError.message)
      }
      
      return false
    } catch (error: any) {
      if (error instanceof CloudflareAPIError) {
        throw error
      }
      console.error('Cloudflare API verification error:', error.message)
      return false
    }
  }

  /**
   * Get account details
   */
  async getAccount(accountId: string) {
    const data = await this.request<any>('GET', `/accounts/${accountId}`)
    return data.result
  }

  /**
   * Create a new zone (add domain)
   */
  async createZone(domain: string, accountId?: string): Promise<CloudflareZone> {
    const payload: any = {
      name: domain,
    }

    if (accountId) {
      payload.account = { id: accountId }
    }

    const data = await this.request<CloudflareZone>('POST', '/zones', payload)
    return data.result
  }

  /**
   * Get zone details
   */
  async getZone(zoneId: string): Promise<CloudflareZone> {
    const data = await this.request<CloudflareZone>('GET', `/zones/${zoneId}`)
    return data.result
  }

  /**
   * List all zones
   */
  async listZones(): Promise<CloudflareZone[]> {
    const data = await this.request<CloudflareZone[]>('GET', '/zones')
    return data.result || []
  }

  /**
   * Create DNS record
   */
  async createDNSRecord(
    zoneId: string,
    record: CloudflareDNSRecord
  ): Promise<CloudflareDNSRecord> {
    const data = await this.request<CloudflareDNSRecord>(
      'POST',
      `/zones/${zoneId}/dns_records`,
      record
    )
    return data.result
  }

  /**
   * List DNS records
   */
  async listDNSRecords(zoneId: string): Promise<CloudflareDNSRecord[]> {
    const data = await this.request<CloudflareDNSRecord[]>(
      'GET',
      `/zones/${zoneId}/dns_records`
    )
    return data.result || []
  }

  /**
   * Update DNS record
   */
  async updateDNSRecord(
    zoneId: string,
    recordId: string,
    record: Partial<CloudflareDNSRecord>
  ): Promise<CloudflareDNSRecord> {
    const data = await this.request<CloudflareDNSRecord>(
      'PUT',
      `/zones/${zoneId}/dns_records/${recordId}`,
      record
    )
    return data.result
  }

  /**
   * Delete DNS record
   */
  async deleteDNSRecord(zoneId: string, recordId: string): Promise<void> {
    await this.request<any>('DELETE', `/zones/${zoneId}/dns_records/${recordId}`)
  }

  /**
   * Delete zone
   */
  async deleteZone(zoneId: string): Promise<void> {
    await this.request<any>('DELETE', `/zones/${zoneId}`)
  }
}
