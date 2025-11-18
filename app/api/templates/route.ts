import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { logActivity } from '@/lib/logging'

export const runtime = 'edge'

// GET /api/templates - List all templates for current user
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()
    const { data, error } = await supabase
      .from('cpanel_templates')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    // Set cache headers - data is cached on client via React Query
    const response = NextResponse.json({ templates: data || [] })
    response.headers.set('Cache-Control', 'private, no-cache, no-store, must-revalidate')
    
    return response
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/templates - Create new template
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const body = await request.json()
    const { template_name, server_ip, is_default } = body

    // Validation
    if (!template_name || !server_ip) {
      return NextResponse.json(
        { error: 'Missing required fields: template_name, server_ip' },
        { status: 400 }
      )
    }

    // Validate IP format
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
    if (!ipRegex.test(server_ip)) {
      return NextResponse.json(
        { error: 'Invalid IP address format' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    // If setting as default, unset other defaults
    if (is_default) {
      await supabase
        .from('cpanel_templates')
        .update({ is_default: false })
        .eq('user_id', user.id)
    }

    // Create template
    const { data, error } = await supabase
      .from('cpanel_templates')
      .insert({
        user_id: user.id,
        template_name: template_name.trim(),
        server_ip: server_ip.trim(),
        is_default: is_default || false,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Template name already exists' },
          { status: 409 }
        )
      }
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    // Log activity
    await logActivity({
      user_id: user.id,
      action_type: 'template_added',
      entity_type: 'template',
      entity_id: data.id,
      entity_name: data.template_name,
      details: {
        server_ip: data.server_ip,
        is_default: data.is_default,
      },
    })

    return NextResponse.json({ template: data }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

