-- Table: brand_rules
-- Store brand-based conditional settings for domain creation
CREATE TABLE IF NOT EXISTS brand_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  brand_name VARCHAR(255) NOT NULL,
  cloudflare_account_id UUID NOT NULL REFERENCES cloudflare_accounts(id) ON DELETE CASCADE,
  cpanel_template_id UUID REFERENCES cpanel_templates(id) ON DELETE SET NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, brand_name)
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_brand_rules_user_id ON brand_rules(user_id);
CREATE INDEX IF NOT EXISTS idx_brand_rules_active ON brand_rules(user_id, is_active) WHERE is_active = true;

-- Trigger to auto-update updated_at
CREATE TRIGGER update_brand_rules_updated_at BEFORE UPDATE ON brand_rules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comment
COMMENT ON TABLE brand_rules IS 'Brand-based conditional settings for auto-selecting Cloudflare account and cPanel template when adding domains';

