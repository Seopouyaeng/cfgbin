import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { verifyUserPin, hasUserPin } from '@/lib/auth/auth'

export const runtime = 'edge'

// POST /api/auth/verify-pin - Verify PIN
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user // Error response

    const body = await request.json()
    const { pin } = body

    if (!pin || pin.length !== 6 || !/^\d{6}$/.test(pin)) {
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
    const isValid = await verifyUserPin(user.id, pin)

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid PIN' },
        { status: 401 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

