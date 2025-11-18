import { createServerClient } from '@/lib/supabase/client'
import { supabase } from '@/lib/supabase/client'

/**
 * Hash PIN menggunakan Web Crypto API (Edge Runtime compatible)
 */
export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(pin)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

/**
 * Verify PIN
 */
export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  const pinHash = await hashPin(pin)
  return pinHash === hash
}

/**
 * Get user profile with PIN info
 */
export async function getUserProfile(userId: string) {
  const supabaseClient = createServerClient()
  const { data, error } = await supabaseClient
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .single()

  if (error) return null
  return data
}

/**
 * Check if user is locked (too many failed PIN attempts)
 */
export async function isUserLocked(userId: string): Promise<boolean> {
  const profile = await getUserProfile(userId)
  if (!profile) return false

  if (profile.locked_until) {
    const now = new Date()
    const lockedUntil = new Date(profile.locked_until)
    if (now < lockedUntil) {
      return true
    }
    // Unlock if lock period has passed
    await unlockUser(userId)
  }

  return false
}

/**
 * Increment failed PIN attempts
 */
export async function incrementFailedPinAttempts(userId: string) {
  const supabaseClient = createServerClient()
  const profile = await getUserProfile(userId)
  
  if (!profile) return

  const newAttempts = (profile.failed_pin_attempts || 0) + 1
  const updates: any = { failed_pin_attempts: newAttempts }

  // Lock user after 5 failed attempts for 15 minutes
  if (newAttempts >= 5) {
    const lockUntil = new Date()
    lockUntil.setMinutes(lockUntil.getMinutes() + 15)
    updates.locked_until = lockUntil.toISOString()
  }

  await supabaseClient
    .from('user_profiles')
    .update(updates)
    .eq('id', userId)
}

/**
 * Reset failed PIN attempts (on successful PIN entry)
 */
export async function resetFailedPinAttempts(userId: string) {
  const supabaseClient = createServerClient()
  await supabaseClient
    .from('user_profiles')
    .update({ 
      failed_pin_attempts: 0,
      locked_until: null 
    })
    .eq('id', userId)
}

/**
 * Unlock user
 */
export async function unlockUser(userId: string) {
  const supabaseClient = createServerClient()
  await supabaseClient
    .from('user_profiles')
    .update({ 
      failed_pin_attempts: 0,
      locked_until: null 
    })
    .eq('id', userId)
}

/**
 * Set PIN for user
 */
export async function setUserPin(userId: string, pin: string) {
  const pinHash = await hashPin(pin)
  const supabaseClient = createServerClient()
  
  const { error } = await supabaseClient
    .from('user_profiles')
    .upsert({
      id: userId,
      pin_hash: pinHash,
      pin_set_at: new Date().toISOString(),
      failed_pin_attempts: 0,
      locked_until: null,
    })

  if (error) throw error
}

/**
 * Verify user PIN
 */
export async function verifyUserPin(userId: string, pin: string): Promise<boolean> {
  // Check if user is locked
  if (await isUserLocked(userId)) {
    throw new Error('Account is locked due to too many failed attempts. Please try again later.')
  }

  const profile = await getUserProfile(userId)
  if (!profile) return false

  const isValid = await verifyPin(pin, profile.pin_hash)
  
  if (isValid) {
    await resetFailedPinAttempts(userId)
    return true
  } else {
    await incrementFailedPinAttempts(userId)
    return false
  }
}

/**
 * Check if user has set PIN
 */
export async function hasUserPin(userId: string): Promise<boolean> {
  const profile = await getUserProfile(userId)
  return !!profile?.pin_hash
}

