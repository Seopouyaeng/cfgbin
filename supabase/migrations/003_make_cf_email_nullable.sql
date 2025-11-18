-- Make cf_email nullable to support API Tokens (which don't require email)
ALTER TABLE cloudflare_accounts 
  ALTER COLUMN cf_email DROP NOT NULL;

-- Add comment to explain
COMMENT ON COLUMN cloudflare_accounts.cf_email IS 'Cloudflare email (required for Global API Key, optional for API Token - used for identification)';

