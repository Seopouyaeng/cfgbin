import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { logActivity } from '@/lib/logging'

export const runtime = 'edge'

// GET /api/brand-rules/[id] - Get brand rule by ID
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()
    const { data, error } = await supabase
      .from('brand_rules')
      .select(`
        *,
        cloudflare_accounts (
          id,
          account_name,
          cf_email
        ),
        cpanel_templates (
          id,
          template_name,
          server_ip
        )
      `)
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single()

    if (error || !data) {
      return NextResponse.json(
        { error: 'Brand rule not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ brandRule: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/brand-rules/[id] - Update brand rule
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const body = await request.json()
    const { brand_name, cloudflare_account_id, cpanel_template_id, is_active } = body

    const supabase = createServerClient()

    // Check if brand rule exists and belongs to user
    const { data: existingRule, error: checkError } = await supabase
      .from('brand_rules')
      .select('id, brand_name')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single()

    if (checkError || !existingRule) {
      return NextResponse.json(
        { error: 'Brand rule not found' },
        { status: 404 }
      )
    }

    // Verify cloudflare_account_id exists if provided
    if (cloudflare_account_id) {
      const { data: account, error: accountError } = await supabase
        .from('cloudflare_accounts')
        .select('id')
        .eq('id', cloudflare_account_id)
        .single()

      if (accountError || !account) {
        return NextResponse.json(
          { error: 'Cloudflare account not found' },
          { status: 404 }
        )
      }
    }

    // Verify cpanel_template_id exists if provided
    if (cpanel_template_id) {
      const { data: template, error: templateError } = await supabase
        .from('cpanel_templates')
        .select('id')
        .eq('id', cpanel_template_id)
        .eq('user_id', user.id)
        .single()

      if (templateError || !template) {
        return NextResponse.json(
          { error: 'cPanel template not found' },
          { status: 404 }
        )
      }
    }

    // Build update object
    const updateData: any = {}
    if (brand_name !== undefined) updateData.brand_name = brand_name.trim()
    if (cloudflare_account_id !== undefined) updateData.cloudflare_account_id = cloudflare_account_id
    if (cpanel_template_id !== undefined) {
      updateData.cpanel_template_id = cpanel_template_id || null
    }
    if (is_active !== undefined) updateData.is_active = is_active

    // Update brand rule
    const { data, error } = await supabase
      .from('brand_rules')
      .update(updateData)
      .eq('id', params.id)
      .eq('user_id', user.id)
      .select(`
        *,
        cloudflare_accounts (
          id,
          account_name,
          cf_email
        ),
        cpanel_templates (
          id,
          template_name,
          server_ip
        )
      `)
      .single()

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'Brand name already exists' },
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
      action_type: 'brand_rule_updated',
      entity_type: 'brand_rule',
      entity_id: data.id,
      entity_name: data.brand_name,
      details: {
        updated_fields: Object.keys(updateData),
        cloudflare_account_id: data.cloudflare_account_id,
        cpanel_template_id: data.cpanel_template_id,
        is_active: data.is_active,
      },
    })

    return NextResponse.json({ brandRule: data })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/brand-rules/[id] - Delete brand rule
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()

    // Check if brand rule exists and belongs to user
    const { data: existingRule, error: checkError } = await supabase
      .from('brand_rules')
      .select('id, brand_name')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .single()

    if (checkError || !existingRule) {
      return NextResponse.json(
        { error: 'Brand rule not found' },
        { status: 404 }
      )
    }

    const brandName = existingRule.brand_name || 'Unknown Brand Rule'

    // Delete brand rule
    const { error } = await supabase
      .from('brand_rules')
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
      action_type: 'brand_rule_deleted',
      entity_type: 'brand_rule',
      entity_id: params.id,
      entity_name: brandName,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

