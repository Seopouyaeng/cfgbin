-- Table: activity_logs
-- Store user activity logs (add, delete domain/account)
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type VARCHAR(50) NOT NULL CHECK (action_type IN ('account_added', 'account_deleted', 'domain_added', 'domain_deleted')),
  entity_type VARCHAR(50) NOT NULL CHECK (entity_type IN ('account', 'domain')),
  entity_id UUID,
  entity_name VARCHAR(255), -- Store name for reference (e.g., account name, domain name)
  details JSONB, -- Store additional details (e.g., account email, domain IP)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action_type ON activity_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity_type ON activity_logs(entity_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC);

-- Index for filtering by user and date
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_created ON activity_logs(user_id, created_at DESC);



