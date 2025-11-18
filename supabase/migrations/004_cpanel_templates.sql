-- Table: cpanel_templates
-- Store cPanel server IP templates for easy reuse
CREATE TABLE IF NOT EXISTS cpanel_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  template_name VARCHAR(255) NOT NULL,
  server_ip VARCHAR(45) NOT NULL, -- IPv4 or IPv6
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, template_name)
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_cpanel_templates_user_id ON cpanel_templates(user_id);

-- Trigger to auto-update updated_at
CREATE TRIGGER update_cpanel_templates_updated_at BEFORE UPDATE ON cpanel_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comment
COMMENT ON TABLE cpanel_templates IS 'cPanel server IP templates for quick domain setup';

