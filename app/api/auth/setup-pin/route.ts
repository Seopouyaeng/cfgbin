import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { setUserPin, hasUserPin } from '@/lib/auth/auth'

export const runtime = 'edge'

// POST /api/auth/setup-pin - Setup PIN for first time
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

    // Check if PIN already set
    const pinExists = await hasUserPin(user.id)
    if (pinExists) {
      return NextResponse.json(
        { error: 'PIN already set. Use change PIN to update.' },
        { status: 400 }
      )
    }

    // Set PIN
    await setUserPin(user.id, pin)

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

