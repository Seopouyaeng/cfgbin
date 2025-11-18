import { createServerClient } from '@/lib/supabase/client'

export type ActionType = 
  | 'account_added' 
  | 'account_deleted' 
  | 'account_updated'
  | 'domain_added' 
  | 'domain_deleted'
  | 'domain_updated'
  | 'dns_record_updated'
  | 'template_added'
  | 'template_updated'
  | 'template_deleted'
  | 'brand_rule_added'
  | 'brand_rule_updated'
  | 'brand_rule_deleted'

export type EntityType = 'account' | 'domain' | 'template' | 'brand_rule'

export interface ActivityLogData {
  user_id: string
  action_type: ActionType
  entity_type: EntityType
  entity_id?: string
  entity_name?: string
  details?: Record<string, any>
}

/**
 * Log user activity to database
 */
export async function logActivity(data: ActivityLogData): Promise<void> {
  try {
    const supabase = createServerClient()
    
    const { error } = await supabase
      .from('activity_logs')
      .insert({
        user_id: data.user_id,
        action_type: data.action_type,
        entity_type: data.entity_type,
        entity_id: data.entity_id || null,
        entity_name: data.entity_name || null,
        details: data.details || null,
      })

    if (error) {
      // Log error but don't throw - logging should not break the main flow
      console.error('Failed to log activity:', error)
    }
  } catch (error) {
    // Log error but don't throw - logging should not break the main flow
    console.error('Error logging activity:', error)
  }
}

