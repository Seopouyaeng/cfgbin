import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { logActivity } from '@/lib/logging'

export const runtime = 'edge'

// GET /api/brand-rules - List all brand rules for current user
export async function GET(request: NextRequest) {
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
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('brand_name', { ascending: true })

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    // Set cache headers - data is cached on client via React Query
    const response = NextResponse.json({ brandRules: data || [] })
    response.headers.set('Cache-Control', 'private, no-cache, no-store, must-revalidate')
    
    return response
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/brand-rules - Create new brand rule
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const body = await request.json()
    const { brand_name, cloudflare_account_id, cpanel_template_id, is_active } = body

    // Validation
    if (!brand_name || !cloudflare_account_id) {
      return NextResponse.json(
        { error: 'Missing required fields: brand_name, cloudflare_account_id' },
        { status: 400 }
      )
    }

    const supabase = createServerClient()

    // Verify cloudflare_account_id exists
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

    // Create brand rule
    const { data, error } = await supabase
      .from('brand_rules')
      .insert({
        user_id: user.id,
        brand_name: brand_name.trim(),
        cloudflare_account_id,
        cpanel_template_id: cpanel_template_id || null,
        is_active: is_active !== undefined ? is_active : true,
      })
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
      action_type: 'brand_rule_added',
      entity_type: 'brand_rule',
      entity_id: data.id,
      entity_name: data.brand_name,
      details: {
        cloudflare_account_id: data.cloudflare_account_id,
        cpanel_template_id: data.cpanel_template_id,
        is_active: data.is_active,
      },
    })

    return NextResponse.json({ brandRule: data }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

