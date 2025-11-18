import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { logActivity } from '@/lib/logging'

export const runtime = 'edge'

// PUT /api/templates/[id] - Update template
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const body = await request.json()
    const { template_name, server_ip, is_default } = body

    // Validation
    if (server_ip) {
      const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/
      if (!ipRegex.test(server_ip)) {
        return NextResponse.json(
          { error: 'Invalid IP address format' },
          { status: 400 }
        )
      }
    }

    const supabase = createServerClient()

    // Check if template exists and belongs to user
    const { data: existing, error: checkError } = await supabase
      .from('cpanel_templates')
      .select('id, template_name')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single()

    if (checkError || !existing) {
      return NextResponse.json(
        { error: 'Template not found' },
        { status: 404 }
      )
    }

    // If setting as default, unset other defaults
    if (is_default) {
      await supabase
        .from('cpanel_templates')
        .update({ is_default: false })
        .eq('user_id', user.id)
        .neq('id', params.id)
    }

    // Update template
    const updateData: any = {}
    if (template_name !== undefined) updateData.template_name = template_name.trim()
    if (server_ip !== undefined) updateData.server_ip = server_ip.trim()
    if (is_default !== undefined) updateData.is_default = is_default

    const { data, error } = await supabase
      .from('cpanel_templates')
      .update(updateData)
      .eq('id', params.id)
      .eq('user_id', user.id)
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
      action_type: 'template_updated',
      entity_type: 'template',
      entity_id: data.id,
      entity_name: data.template_name,
      details: {
        updated_fields: Object.keys(updateData),
        server_ip: data.server_ip,
        is_default: data.is_default,
      },
    })

    return NextResponse.json({ template: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/templates/[id] - Delete template
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()

    // Check if template exists and belongs to user
    const { data: existing, error: checkError } = await supabase
      .from('cpanel_templates')
      .select('id, template_name')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single()

    if (checkError || !existing) {
      return NextResponse.json(
        { error: 'Template not found' },
        { status: 404 }
      )
    }

    const templateName = existing.template_name || 'Unknown Template'

    // Delete template
    const { error } = await supabase
      .from('cpanel_templates')
      .delete()
      .eq('id', params.id)
      .eq('user_id', user.id)

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    // Log activity
    await logActivity({
      user_id: user.id,
      action_type: 'template_deleted',
      entity_type: 'template',
      entity_id: params.id,
      entity_name: templateName,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

