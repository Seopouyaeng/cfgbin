-- Add template and brand_rule action types to activity_logs
ALTER TABLE activity_logs 
DROP CONSTRAINT IF EXISTS activity_logs_action_type_check;

ALTER TABLE activity_logs 
ADD CONSTRAINT activity_logs_action_type_check 
CHECK (action_type IN (
  'account_added', 
  'account_deleted', 
  'account_updated',
  'domain_added', 
  'domain_deleted',
  'domain_updated',
  'template_added',
  'template_updated',
  'template_deleted',
  'brand_rule_added',
  'brand_rule_updated',
  'brand_rule_deleted'
));

-- Update entity_type constraint to include template and brand_rule
ALTER TABLE activity_logs 
DROP CONSTRAINT IF EXISTS activity_logs_entity_type_check;

ALTER TABLE activity_logs 
ADD CONSTRAINT activity_logs_entity_type_check 
CHECK (entity_type IN ('account', 'domain', 'template', 'brand_rule'));



