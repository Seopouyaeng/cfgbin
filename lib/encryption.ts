/**
 * Simple encryption/decryption for API keys
 * Uses Web Crypto API (compatible with Edge Runtime)
 */

const ALGORITHM = 'AES-GCM'
const KEY_LENGTH = 256
const IV_LENGTH = 12

/**
 * Derive encryption key from password
 */
async function deriveKey(password: string): Promise<CryptoKey> {
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode('cloudflare-panel-salt'), // Fixed salt for consistency
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: ALGORITHM, length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  )
}

/**
 * Encrypt API key
 */
export async function encryptApiKey(apiKey: string): Promise<string> {
  return encrypt(apiKey)
}

/**
 * Decrypt API key
 */
export async function decryptApiKey(encryptedKey: string): Promise<string> {
  return decrypt(encryptedKey)
}

/**
 * Generic encrypt function for any string data
 */
export async function encrypt(data: string): Promise<string> {
  const encryptionKey = process.env.ENCRYPTION_KEY
  
  if (!encryptionKey) {
    throw new Error('ENCRYPTION_KEY environment variable is not set')
  }

  const key = await deriveKey(encryptionKey)
  const encoder = new TextEncoder()
  const dataBytes = encoder.encode(data)
  
  // Generate random IV
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  
  const encrypted = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    dataBytes
  )

  // Combine IV and encrypted data
  const combined = new Uint8Array(IV_LENGTH + encrypted.byteLength)
  combined.set(iv, 0)
  combined.set(new Uint8Array(encrypted), IV_LENGTH)

  // Convert to base64 for storage (Edge Runtime compatible)
  // Use manual base64 encoding to avoid "Illegal invocation" errors
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let binary = ''
  for (let i = 0; i < combined.length; i++) {
    binary += String.fromCharCode(combined[i])
  }
  
  // Manual base64 encoding (Edge Runtime safe)
  // Ensure proper padding for base64 (length must be multiple of 4)
  let result = ''
  for (let i = 0; i < binary.length; i += 3) {
    const a = binary.charCodeAt(i)
    const b = i + 1 < binary.length ? binary.charCodeAt(i + 1) : 0
    const c = i + 2 < binary.length ? binary.charCodeAt(i + 2) : 0
    const bitmap = (a << 16) | (b << 8) | c
    result += chars.charAt((bitmap >> 18) & 63)
    result += chars.charAt((bitmap >> 12) & 63)
    if (i + 1 < binary.length) {
      result += chars.charAt((bitmap >> 6) & 63)
    } else {
      result += '='
    }
    if (i + 2 < binary.length) {
      result += chars.charAt(bitmap & 63)
    } else {
      result += '='
    }
  }
  
  // Ensure result length is multiple of 4 (base64 requirement)
  while (result.length % 4 !== 0) {
    result += '='
  }
  
  return result
}

/**
 * Generic decrypt function for any encrypted string data
 */
export async function decrypt(encryptedData: string): Promise<string> {
  const encryptionKey = process.env.ENCRYPTION_KEY
  
  if (!encryptionKey) {
    throw new Error('ENCRYPTION_KEY environment variable is not set')
  }

  try {
    const key = await deriveKey(encryptionKey)
    
    // Decode from base64 (Edge Runtime compatible)
    // Use manual base64 decoding to avoid "Illegal invocation" errors
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    let binaryString = ''
    let i = 0
    
    // Clean and validate base64 string
    let cleanData = encryptedData.replace(/[\s\n\r]/g, '') // Remove whitespace
    // Keep base64 chars including padding (=)
    cleanData = cleanData.replace(/[^A-Za-z0-9\+\/=]/g, '')
    
    // Add padding if needed (base64 must be multiple of 4)
    // Only add padding if string doesn't already end with =
    const paddingNeeded = (4 - (cleanData.length % 4)) % 4
    if (paddingNeeded > 0 && !cleanData.endsWith('=')) {
      cleanData += '='.repeat(paddingNeeded)
    }
    
    // Validate base64 string length (must be multiple of 4 after padding)
    if (cleanData.length % 4 !== 0) {
      throw new Error(`Invalid base64 string length: ${cleanData.length} (must be multiple of 4)`)
    }
    
    while (i < cleanData.length) {
      const char1 = cleanData.charAt(i++)
      const char2 = cleanData.charAt(i++)
      const char3 = cleanData.charAt(i++)
      const char4 = cleanData.charAt(i++)
      
      const encoded1 = chars.indexOf(char1)
      const encoded2 = chars.indexOf(char2)
      const encoded3 = char3 === '=' ? 64 : chars.indexOf(char3)
      const encoded4 = char4 === '=' ? 64 : chars.indexOf(char4)
      
      if (encoded1 === -1 || encoded2 === -1 || encoded3 === -1 || encoded4 === -1) {
        throw new Error(`Invalid base64 character at position ${i - 4}: ${char1}${char2}${char3}${char4}`)
      }
      
      const bitmap = (encoded1 << 18) | (encoded2 << 12) | (encoded3 << 6) | encoded4
      binaryString += String.fromCharCode((bitmap >> 16) & 255)
      if (encoded3 !== 64) binaryString += String.fromCharCode((bitmap >> 8) & 255)
      if (encoded4 !== 64) binaryString += String.fromCharCode(bitmap & 255)
    }
    
    // Validate minimum length (must have IV + at least some encrypted data)
    if (binaryString.length < IV_LENGTH + 1) {
      throw new Error('Encrypted data is too short')
    }
    
    const combined = new Uint8Array(binaryString.length)
    for (let i = 0; i < binaryString.length; i++) {
      combined[i] = binaryString.charCodeAt(i)
    }
    
    // Extract IV and encrypted data
    const iv = combined.slice(0, IV_LENGTH)
    const encrypted = combined.slice(IV_LENGTH)

    const decrypted = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv },
      key,
      encrypted
    )

    const decoder = new TextDecoder()
    return decoder.decode(decrypted)
  } catch (error: any) {
    // Provide more detailed error messages
    if (error instanceof Error && error.message.includes('ENCRYPTION_KEY')) {
      throw error
    }
    if (error instanceof Error && (error.message.includes('base64') || error.message.includes('too short'))) {
      throw new Error(`Invalid encrypted data format: ${error.message}`)
    }
    if (error instanceof Error && error.message.includes('decrypt')) {
      throw new Error(`Decryption failed: ${error.message}. The data may be corrupted or encrypted with a different key.`)
    }
    throw new Error(`Decryption error: ${error?.message || 'Unknown error'}`)
  }
}

