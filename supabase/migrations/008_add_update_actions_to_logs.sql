-- Add account_updated and domain_updated action types to activity_logs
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
  'domain_updated'
));



